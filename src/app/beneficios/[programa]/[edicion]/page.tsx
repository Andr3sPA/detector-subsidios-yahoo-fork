import Link from "next/link";
import { notFound } from "next/navigation";
import { connectDatabase } from "../../../../db";
import { selectProgramRound, getRoundStatus } from "../../../../repositories/program-rounds";
import { listProgramRoundHistory } from "../../../../repositories/program-round-history";
import { parseProgramRoundStatusObservations, programRoundStatusObservationsQuery } from "../../../../repositories/program-round-status-observations";
import { listProgramRoundCoverageHistory } from "../../../../repositories/program-round-coverage-history";
import { listProgramRoundFinancingHistory } from "../../../../repositories/program-round-financing-history";
import { listProgramRoundRequirementHistory } from "../../../../repositories/program-round-requirement-history";
import { benefitTypeLabels, directoryHref, directoryStatusLabels } from "../../../../services/directory-filters";
import { coverageLabel, findRoundFacts, roundFacts, topicLabels } from "../../../../services/round-facts";
import { calendarDate, localDateTime, officialLink } from "../../../../services/round-display";
import { describeRoundHistory, describeRoundStatusTransitions } from "../../../../services/round-history";
import { describeCoverageHistory } from "../../../../services/coverage-history";
import { describeFinancingHistory } from "../../../../services/financing-history";
import { describeRequirementHistory } from "../../../../services/requirement-history";
import { compatibilityHref } from "../../../../services/compatibility";
import { calendarDownload } from "../../../../services/calendar-download";
import { calendarClosingEvent } from "../../../../services/opportunity-calendar";
import { OfficialSourceLink } from "../../../../components/official-source-link";

export const metadata = { title: "Ficha de convocatoria" };
export const dynamic = "force-dynamic";

function isMissingRelation(error: unknown) {
  const cause = error instanceof Error ? error.cause : undefined;
  const databaseError = cause && typeof cause === "object" && "code" in cause ? cause : error;
  return Boolean(
    databaseError
    && typeof databaseError === "object"
    && "code" in databaseError
    && databaseError.code === "42P01",
  );
}

export default async function RoundPage({ params }: { params: Promise<{ programa: string; edicion: string }> }) {
  const { programa, edicion } = await params;
  const edition = roundFacts.find((item) => item.programSlug === programa
    && (item.routeKey === edicion || item.routeAliases?.includes(edicion)))?.edition ?? edicion;
  const now = new Date();
  const result = await Promise.resolve().then(async () => {
    const db = connectDatabase();
    const editionQuery = selectProgramRound(db, programa, edition, now);
    const historyQueries = [
      editionQuery,
      listProgramRoundHistory(db, programa, edition),
      listProgramRoundCoverageHistory(db, programa, edition),
      listProgramRoundFinancingHistory(db, programa, edition),
      listProgramRoundRequirementHistory(db, programa, edition),
    ] as const;
    try {
      const [record, history, coverage, financing, requirements, observations] = await db.batch([
        ...historyQueries,
        db.execute(programRoundStatusObservationsQuery(programa, edition)),
      ]);
      const persistedStatusObservations = record.length ? parseProgramRoundStatusObservations(observations) : [];
      return { data: [record, history, coverage, financing, requirements], historyAvailable: true, persistedStatusObservations } as const;
    } catch (error) {
      if (!isMissingRelation(error)) throw error;
      try {
        const data = await db.batch([...historyQueries]);
        return { data, historyAvailable: true, persistedStatusObservations: [] } as const;
      } catch (historyError) {
        if (!isMissingRelation(historyError)) throw historyError;
        return { data: [await editionQuery, [], [], [], []], historyAvailable: false, persistedStatusObservations: [] } as const;
      }
    }
  });
  const {
    data: [[record], history, coverageHistory, financingHistory, requirementHistory],
    historyAvailable,
    persistedStatusObservations,
  } = result;
  if (!record) notFound();
  const round = { ...record, status: getRoundStatus(record, now) };
  const facts = findRoundFacts(round.programSlug, round.edition);
  const officialStatusObservations = [...new Map(
    [...(facts?.officialStatusObservations ?? []), ...persistedStatusObservations]
      .map((observation) => [
        `${observation.observedOn}:${observation.sourceUrl}:${observation.status}:${observation.note}`,
        observation,
      ] as const),
  ).values()].sort((left, right) => right.observedOn.localeCompare(left.observedOn));
  const historyEntries = describeRoundHistory(history);
  const statusTransitions = describeRoundStatusTransitions(history, getRoundStatus);
  const coverageHistoryEntries = describeCoverageHistory(coverageHistory);
  const financingHistoryEntries = describeFinancingHistory(financingHistory);
  const requirementHistoryEntries = describeRequirementHistory(requirementHistory);
  const url = officialLink(round.sourceUrl);
  const assistant = round.status !== "closed" && facts?.requirements?.length
    ? compatibilityHref(round.programSlug, round.edition)
    : null;
  const deadline = round.status === "closed" ? null : calendarDownload(calendarClosingEvent(round), now);
  const application = (round.status === "open" || round.status === "closing_day") && facts?.applicationUrl
    ? officialLink(facts.applicationUrl) : null;

  return (
    <article className="mx-auto max-w-4xl">
      <Link href="/beneficios" className="text-sm font-semibold text-[var(--green)] underline underline-offset-4">Volver al directorio</Link>
      <header className="directory-heading mt-6">
        <p className="eyebrow">{round.entityName}</p>
        <h1 className="display-title">{round.programName}</h1>
        <p>Edición {round.edition}</p>
        {facts && <p>{facts.summary}</p>}
      </header>
      <div className="directory-grid">
        <aside className="directory-filters" aria-label="Datos de la convocatoria">
          <span className="state-label w-fit" data-state={round.status}>
            {round.status === "open" ? facts?.statusLabel ?? directoryStatusLabels[round.status] : directoryStatusLabels[round.status]}
          </span>
          <p className="text-sm">Estado calculado según las fechas publicadas; no confirma que el formulario acepte solicitudes.</p>
          {facts?.statusDisclaimer && <p className="text-sm">{facts.statusDisclaimer}</p>}
          <dl className="grid gap-3">
            <div><dt className="font-semibold">Tipo de beneficio</dt><dd>{round.benefitType ? benefitTypeLabels[round.benefitType] : "No publicada"}</dd></div>
            <div><dt className="font-semibold">Cobertura</dt><dd>{coverageHistory?.length
              ? coverageLabel(coverageHistory[coverageHistory.length - 1].coverage)
              : facts ? coverageLabel(facts.territories) : "No publicada"}</dd></div>
            <div><dt className="font-semibold">Apertura</dt><dd>{round.opensAt ? localDateTime(round.opensAt) + " (hora de Colombia)" : round.opensOn ? calendarDate(round.opensOn) : "No publicada"}</dd></div>
            <div>
              <dt className="font-semibold">Cierre</dt>
              <dd>{round.closesAt ? localDateTime(round.closesAt) + " (hora de Colombia)" : round.closesOn ? calendarDate(round.closesOn) : "No publicada"}</dd>
              {deadline && <dd><a href={deadline.href} download={deadline.filename} className="inline-block font-semibold text-[var(--green)] underline underline-offset-4">Descargar cierre (.ics)</a></dd>}
            </div>
            <div><dt className="font-semibold">Publicación o actualización oficial</dt><dd>{calendarDate(round.publishedOn)}</dd></div>
            {round.lastVerifiedAt && <div><dt className="font-semibold">Última verificación</dt><dd>{localDateTime(round.lastVerifiedAt)}</dd></div>}
          </dl>
        </aside>
        <div className="directory-notice grid gap-5">
          {facts && (
            <Link
              href={`${directoryHref({ query: "", topic: facts.topic }, 1)}#resultados`}
              prefetch={false}
              className="w-fit font-semibold text-[var(--green)] underline underline-offset-4"
            >
              Explorar convocatorias de {topicLabels[facts.topic].toLocaleLowerCase("es-CO")}
            </Link>
          )}
          <section>
            <h2 className="font-bold">A quién se dirige</h2>
            <p>{facts?.audience ?? "No publicada en la evidencia revisada."}</p>
          </section>
          {assistant && <Link href={assistant} className="w-fit font-semibold text-[var(--green)] underline underline-offset-4">Revisar requisitos en el asistente</Link>}
          <section>
            <h2 className="font-bold">Financiación, cupos o recursos anunciados</h2>
            <p>{facts?.financing ?? "No publicados en la evidencia revisada."}</p>
          </section>
          {officialStatusObservations.length ? (
            <section>
              <h2 className="font-bold">Historial de observaciones oficiales de estado</h2>
              <p>Estas observaciones reflejan lo que informó la entidad en cada fecha; no reemplazan el cronograma ni confirman que el formulario siga operando.</p>
              <ol className="mt-3 grid gap-4">
                {officialStatusObservations.map((observation) => (
                  <li
                    key={`${observation.observedOn}:${observation.sourceUrl}:${observation.status}:${observation.note}`}
                    className="border-l-2 border-[var(--green)] pl-4"
                  >
                    <p className="font-semibold">
                      {observation.status === "open"
                        ? "Inscripción abierta"
                        : observation.status === "closed"
                          ? "Inscripción cerrada"
                          : "No disponible"}{" "}
                      según la fuente consultada el {calendarDate(observation.observedOn)}.
                    </p>
                    <p>{observation.note}</p>
                    <OfficialSourceLink href={observation.sourceUrl} className="mt-2 inline-block font-semibold text-[var(--green)] underline underline-offset-4">
                      Ver evidencia oficial de esta observación
                    </OfficialSourceLink>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
          <section>
            <h2 className="font-bold">Proceso publicado</h2>
            {facts?.steps
              ? <ol className="ml-5 mt-2 list-decimal space-y-1">{facts.steps.map(step => <li key={step}>{step}</li>)}</ol>
              : <p>No publicado en la evidencia revisada.</p>}
          </section>
          {application && <OfficialSourceLink href={application} className="w-fit font-semibold text-[var(--green)] underline underline-offset-4">Ir al portal oficial de postulación</OfficialSourceLink>}
          {facts?.applicationUrl && !application && <p>Portal oficial no enlazado: el destino no cumple las condiciones de seguridad.</p>}
          {url
            ? <section><h2 className="font-bold">Consulta los requisitos completos</h2><p className="my-2">La entidad responsable publica las condiciones y los documentos de esta edición.</p><OfficialSourceLink href={url} className="font-semibold text-[var(--green)] underline underline-offset-4">Ver fuente oficial</OfficialSourceLink></section>
            : <p>Fuente oficial no enlazada: el destino no cumple las condiciones de seguridad.</p>}
        </div>
      </div>
      {!historyAvailable ? (
        <p className="directory-notice mt-8">El historial de cambios de esta convocatoria no está disponible en este momento.</p>
      ) : <>
      <section className="directory-notice mt-8" aria-labelledby="round-history-heading">
        <h2 id="round-history-heading" className="font-bold">Historial público de cambios verificados</h2>
        <p>Compara las fechas y el tipo de beneficio guardados para esta edición. Cada versión enlaza la evidencia oficial usada.</p>
        {historyEntries.length
          ? <ol className="mt-4 grid gap-4">
            {historyEntries.map(({ version, initial, changes }) => {
              const evidenceUrl = officialLink(version.sourceUrl);
              return (
                <li key={version.id} className="border-l-2 border-[var(--green)] pl-4">
                  <p className="font-semibold">{version.verifiedAt ? `Verificada ${localDateTime(version.verifiedAt)} (hora de Colombia)` : "Versión inicial; fecha de verificación no registrada"}</p>
                  {initial
                    ? <p>Primera versión conservada; no se atribuyen cambios anteriores al historial.</p>
                    : changes.length
                      ? <ul className="mt-2 list-disc pl-5">{changes.map(({ field, from, to }) => <li key={field}>{field}: {from} → {to}</li>)}</ul>
                      : <p>La verificación no encontró cambios en los campos conservados.</p>}
                  {evidenceUrl
                    ? <OfficialSourceLink href={evidenceUrl} className="mt-2 inline-block font-semibold text-[var(--green)] underline underline-offset-4">Evidencia oficial de esta versión</OfficialSourceLink>
                    : <p className="mt-2">Fuente oficial no disponible.</p>}
                </li>
              );
            })}
          </ol>
          : <p className="mt-3">Aún no hay versiones verificadas de esta edición.</p>}
      </section>
      <section className="directory-notice mt-8" aria-labelledby="status-history-heading">
        <h2 id="status-history-heading" className="font-bold">Transiciones de estado derivadas</h2>
        <p>Los estados se calculan con las fechas guardadas en cada versión, evaluadas a su hora de verificación. Solo se comparan versiones consecutivas con hora registrada; no se reconstruyen estados anteriores ni pasos no observados.</p>
        {statusTransitions.length
          ? <ol className="mt-4 grid gap-4">
            {statusTransitions.map(({ previousVersion, previousStatus, version, status }) => {
              const previousEvidenceUrl = officialLink(previousVersion.sourceUrl);
              const evidenceUrl = officialLink(version.sourceUrl);
              return (
                <li key={`${previousVersion.id}-${version.id}`} className="border-l-2 border-[var(--green)] pl-4">
                  <p className="font-semibold">{directoryStatusLabels[previousStatus]} → {directoryStatusLabels[status]}</p>
                  <p>Estado anterior derivado al verificar {localDateTime(previousVersion.verifiedAt)} (hora de Colombia).</p>
                  <p>Estado actual derivado al verificar {localDateTime(version.verifiedAt)} (hora de Colombia).</p>
                  {previousEvidenceUrl
                    ? <OfficialSourceLink href={previousEvidenceUrl} className="mt-2 inline-block font-semibold text-[var(--green)] underline underline-offset-4">Evidencia oficial del estado anterior</OfficialSourceLink>
                    : <p className="mt-2">Fuente oficial anterior no disponible.</p>}
                  {evidenceUrl
                    ? <OfficialSourceLink href={evidenceUrl} className="mt-2 inline-block font-semibold text-[var(--green)] underline underline-offset-4">Evidencia oficial del estado actual</OfficialSourceLink>
                    : <p className="mt-2">Fuente oficial actual no disponible.</p>}
                </li>
              );
            })}
          </ol>
          : <p className="mt-3">No hay transiciones derivables entre versiones consecutivas con hora de verificación registrada.</p>}
      </section>
      <section className="directory-notice mt-8" aria-labelledby="coverage-history-heading">
        <h2 id="coverage-history-heading" className="font-bold">Historial público de cobertura</h2>
        <p>Conserva las coberturas registradas para esta edición y enlaza cada versión con su fuente oficial.</p>
        {coverageHistoryEntries.length
          ? <ol className="mt-4 grid gap-4">
            {coverageHistoryEntries.map(({ version, initial, sourceChanged, added, removed }) => {
              const evidenceUrl = officialLink(version.sourceUrl);
              return (
                <li key={version.id} className="border-l-2 border-[var(--green)] pl-4">
                  <p className="font-semibold">{version.verifiedAt
                    ? `Verificada ${localDateTime(version.verifiedAt)} (hora de Colombia)`
                    : "Versión inicial; fecha de verificación no registrada"}</p>
                  <p className="mt-2">Cobertura: {coverageLabel(version.coverage)}</p>
                  {initial
                    ? <p>Primera cobertura conservada; no se atribuyen cambios anteriores al historial.</p>
                    : added.length || removed.length
                      ? <ul className="mt-2 list-disc pl-5">
                        {added.map((territory) => <li key={`added-${territory}`}>Cobertura añadida: {coverageLabel([territory])}</li>)}
                        {removed.map((territory) => <li key={`removed-${territory}`}>Cobertura retirada: {coverageLabel([territory])}</li>)}
                      </ul>
                      : <p>{sourceChanged
                        ? "La cobertura no cambió; se actualizó la fuente de evidencia."
                        : "La verificación no encontró cambios en la cobertura."}</p>}
                  {evidenceUrl
                    ? <OfficialSourceLink href={evidenceUrl} className="mt-2 inline-block font-semibold text-[var(--green)] underline underline-offset-4">Evidencia oficial de esta cobertura</OfficialSourceLink>
                    : <p className="mt-2">Fuente oficial no disponible.</p>}
                </li>
              );
            })}
          </ol>
          : <p className="mt-3">Aún no hay versiones de cobertura registradas.</p>}
      </section>
      <section className="directory-notice mt-8" aria-labelledby="financing-history-heading">
        <h2 id="financing-history-heading" className="font-bold">Historial de montos y financiación publicada</h2>
        <p>Conserva el texto oficial de cupos o presupuesto publicado. No convierte ni estima montos.</p>
        {financingHistoryEntries.length
          ? <ol className="mt-4 grid gap-4">
            {financingHistoryEntries.map(({ version, initial, changed }) => {
              const evidenceUrl = officialLink(version.sourceUrl);
              return (
                <li key={version.id} className="border-l-2 border-[var(--green)] pl-4">
                  <p className="font-semibold">{version.verifiedAt
                    ? `Verificada ${localDateTime(version.verifiedAt)} (hora de Colombia)`
                    : "Versión inicial; fecha de verificación no registrada"}</p>
                  <p className="mt-2">{version.financingText}</p>
                  {initial
                    ? <p>Primera evidencia conservada; no se atribuyen cambios anteriores al historial.</p>
                    : changed
                      ? <p>Se publicó una evidencia distinta de montos o financiación.</p>
                      : <p>La verificación no encontró cambios en el texto publicado.</p>}
                  {evidenceUrl
                    ? <OfficialSourceLink href={evidenceUrl} className="mt-2 inline-block font-semibold text-[var(--green)] underline underline-offset-4">Evidencia oficial de esta versión</OfficialSourceLink>
                    : <p className="mt-2">Fuente oficial no disponible.</p>}
                </li>
              );
            })}
          </ol>
          : <p className="mt-3">No hay montos ni recursos verificados versionados para esta edición.</p>}
      </section>
      <section className="directory-notice mt-8" aria-labelledby="requirement-history-heading">
        <h2 id="requirement-history-heading" className="font-bold">Historial público de requisitos oficiales</h2>
        <p>Conserva las condiciones estructuradas a partir de la fuente oficial y compara cada versión con la anterior.</p>
        {requirementHistoryEntries.length
          ? <ol className="mt-4 grid gap-4">
            {requirementHistoryEntries.map(({ version, initial, sourceChanged, added, removed, changed }) => {
              const evidenceUrl = officialLink(version.sourceUrl);
              return (
                <li key={version.id} className="border-l-2 border-[var(--green)] pl-4">
                  <p className="font-semibold">{version.verifiedAt
                    ? `Verificada ${localDateTime(version.verifiedAt)} (hora de Colombia)`
                    : "Versión inicial; fecha de verificación no registrada"}</p>
                  {version.requirements.length
                    ? <ul className="mt-2 list-disc pl-5">{version.requirements.map((requirement) => (
                      <li key={requirement.id}><span className="font-semibold">{requirement.question}</span> {requirement.explanation}</li>
                    ))}</ul>
                    : <p className="mt-2">La fuente oficial consultada no publicó requisitos estructurados para esta versión.</p>}
                  {initial
                    ? <p className="mt-2">Primera versión conservada; no se atribuyen cambios anteriores al historial.</p>
                    : added.length || removed.length || changed.length
                      ? <ul className="mt-2 list-disc pl-5">
                        {added.map(({ id, question }) => <li key={`added-${id}`}>Requisito añadido: {question}</li>)}
                        {removed.map(({ id, question }) => <li key={`removed-${id}`}>Requisito retirado: {question}</li>)}
                        {changed.map(({ from, to }) => <li key={`changed-${to.id}`}>
                          <span>Requisito actualizado: {from.question} → {to.question}</span>
                          {from.explanation !== to.explanation && (
                            <p>Explicación: {from.explanation} → {to.explanation}</p>
                          )}
                        </li>)}
                      </ul>
                      : <p className="mt-2">{sourceChanged
                        ? "Los requisitos no cambiaron; se actualizó la fuente de evidencia."
                        : "La verificación no encontró cambios en los requisitos."}</p>}
                  {evidenceUrl
                    ? <OfficialSourceLink href={evidenceUrl} className="mt-2 inline-block font-semibold text-[var(--green)] underline underline-offset-4">Evidencia oficial de estos requisitos</OfficialSourceLink>
                    : <p className="mt-2">Fuente oficial no disponible.</p>}
                </li>
              );
            })}
          </ol>
          : <p className="mt-3">No hay requisitos oficiales versionados para esta edición.</p>}
      </section>
      </>}
    </article>
  );
}
