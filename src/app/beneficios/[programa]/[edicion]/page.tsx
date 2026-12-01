import Link from "next/link";
import { notFound } from "next/navigation";
import { connectDatabase } from "../../../../db";
import { findProgramRound } from "../../../../repositories/program-rounds";
import { listProgramRoundHistory } from "../../../../repositories/program-round-history";
import { benefitTypeLabels, directoryStatusLabels } from "../../../../services/directory-filters";
import { coverageLabel, findRoundFacts, roundFacts, topicLabels } from "../../../../services/round-facts";
import { calendarDate, localDateTime, officialLink } from "../../../../services/round-display";
import { describeRoundHistory } from "../../../../services/round-history";
import { compatibilityHref } from "../../../../services/compatibility";
import { calendarDownload } from "../../../../services/calendar-download";
import { calendarClosingEvent } from "../../../../services/opportunity-calendar";

export const metadata = { title: "Ficha de convocatoria" };
export const dynamic = "force-dynamic";

export default async function RoundPage({ params }: { params: Promise<{ programa: string; edicion: string }> }) {
  const { programa, edicion } = await params;
  const edition = roundFacts.find((item) => item.programSlug === programa && item.routeKey === edicion)?.edition ?? edicion;
  const now = new Date();
  let round: Awaited<ReturnType<typeof findProgramRound>> | undefined;
  let history: Awaited<ReturnType<typeof listProgramRoundHistory>> | undefined;
  try {
    const db = connectDatabase();
    [round, history] = await Promise.all([
      findProgramRound(db, programa, edition, now),
      listProgramRoundHistory(db, programa, edition),
    ]);
  } catch {
    round = undefined;
    history = undefined;
  }
  if (round === null) notFound();
  if (!round) {
    return <div className="directory-notice"><h1 className="display-title">Ficha no disponible</h1><Link href="/beneficios" className="underline">Volver al directorio</Link></div>;
  }
  const facts = findRoundFacts(round.programSlug, round.edition);
  const historyEntries = history ? describeRoundHistory(history) : [];
  const url = officialLink(round.sourceUrl);
  const assistant = round.status !== "closed" ? compatibilityHref(round.programSlug, round.edition) : null;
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
          <span className="state-label w-fit" data-state={round.status}>{directoryStatusLabels[round.status]}</span>
          <dl className="grid gap-3">
            <div><dt className="font-semibold">Tipo de beneficio</dt><dd>{round.benefitType ? benefitTypeLabels[round.benefitType] : "No publicada"}</dd></div>
            <div><dt className="font-semibold">Cobertura</dt><dd>{facts ? coverageLabel(facts.territories) : "No publicada"}</dd></div>
            <div><dt className="font-semibold">Apertura</dt><dd>{round.opensAt ? localDateTime(round.opensAt) + " (hora de Colombia)" : round.opensOn ? calendarDate(round.opensOn) : "No publicada"}</dd></div>
            <div>
              <dt className="font-semibold">Cierre</dt>
              <dd>{round.closesAt ? localDateTime(round.closesAt) + " (hora de Colombia)" : round.closesOn ? calendarDate(round.closesOn) : "No publicada"}</dd>
              {deadline && <dd><a href={deadline.href} download={deadline.filename} className="inline-block font-semibold text-[var(--green)] underline underline-offset-4">Descargar cierre (.ics)</a></dd>}
            </div>
            <div><dt className="font-semibold">Publicación oficial</dt><dd>{calendarDate(round.publishedOn)}</dd></div>
            {round.lastVerifiedAt && <div><dt className="font-semibold">Última verificación</dt><dd>{localDateTime(round.lastVerifiedAt)}</dd></div>}
          </dl>
        </aside>
        <div className="directory-notice grid gap-5">
          {facts && <p className="eyebrow">{topicLabels[facts.topic]}</p>}
          <section>
            <h2 className="font-bold">A quién se dirige</h2>
            <p>{facts?.audience ?? "No publicada en la evidencia revisada."}</p>
          </section>
          {assistant && <Link href={assistant} className="w-fit font-semibold text-[var(--green)] underline underline-offset-4">Revisar requisitos en el asistente</Link>}
          <section>
            <h2 className="font-bold">Cupos o recursos anunciados</h2>
            <p>{facts?.financing ?? "No publicados en la evidencia revisada."}</p>
          </section>
          <section>
            <h2 className="font-bold">Proceso publicado</h2>
            {facts?.steps
              ? <ol className="ml-5 mt-2 list-decimal space-y-1">{facts.steps.map(step => <li key={step}>{step}</li>)}</ol>
              : <p>No publicado en la evidencia revisada.</p>}
          </section>
          {application && <a href={application} className="w-fit font-semibold text-[var(--green)] underline underline-offset-4">Ir al portal oficial de postulación</a>}
          {url && <section><h2 className="font-bold">Consulta los requisitos completos</h2><p className="my-2">La entidad responsable publica las condiciones y los documentos de esta edición.</p><a href={url} className="font-semibold text-[var(--green)] underline underline-offset-4">Ver fuente oficial</a></section>}
        </div>
      </div>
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
                    ? <a href={evidenceUrl} className="mt-2 inline-block font-semibold text-[var(--green)] underline underline-offset-4">Evidencia oficial de esta versión</a>
                    : <p className="mt-2">Fuente oficial no disponible.</p>}
                </li>
              );
            })}
          </ol>
          : <p className="mt-3">Aún no hay versiones verificadas de esta edición.</p>}
      </section>
    </article>
  );
}
