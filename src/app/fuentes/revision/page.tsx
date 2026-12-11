import { OfficialSourceLink } from "../../../components/official-source-link";
import { SectionPage } from "../../../components/section-page";
import { connectDatabase } from "../../../db";
import { listOpportunityDiscoveryReviews } from "../../../repositories/gemini-opportunity-discovery";
import { listPendingSourceMonitorReviews } from "../../../repositories/source-monitor";
import {
  officialPageReviewCandidates,
  officialProgramLeads,
  removeCandidatesAlreadyInDiscoveryQueue,
} from "../../../services/sources/official-page-review";

export const dynamic = "force-dynamic";
export const metadata = { title: "Revisión de señales de fuentes" };

function localDateTime(date: Date) {
  return new Intl.DateTimeFormat("es-CO", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "America/Bogota",
  }).format(date);
}

export default async function Page() {
  const db = process.env.DATABASE_URL?.trim() ? connectDatabase() : null;
  const queues = db
    ? await Promise.all([
        listPendingSourceMonitorReviews(db),
        listOpportunityDiscoveryReviews(db),
      ])
    : [
        { kind: "unconfigured" as const },
        { kind: "unconfigured" as const },
      ];
  const [queue, discoveryQueue] = queues;
  const manualCandidates = removeCandidatesAlreadyInDiscoveryQueue(
    officialPageReviewCandidates,
    discoveryQueue.kind === "ready" ? discoveryQueue.reviews.map((review) => review.sourceUrl) : [],
  );

  return (
    <SectionPage title={metadata.title}>
      <p>
        Esta vista de solo lectura muestra señales técnicas pendientes sobre fuentes oficiales ya aprobadas.
        Pueden reflejar cambios de metadatos o respuestas que requieren revisión; no confirman que una convocatoria haya cambiado, esté abierta ni tenga cupos.
      </p>
      {queue.kind === "unconfigured" ? (
        <p className="directory-notice mt-4">
          La cola no está disponible en este entorno. Requiere configurar la base y aplicar la migración local 0016 en un entorno autorizado.
        </p>
      ) : queue.reviews.length === 0 ? (
        <p className="directory-notice mt-4">No hay señales técnicas pendientes de revisión.</p>
      ) : (
        <ul className="mt-4 divide-y divide-[var(--line)]">
          {queue.reviews.map((review) => (
            <li key={review.sourceKey} className="grid gap-2 py-4">
              <h2 className="text-xl font-semibold">{review.name}</h2>
              <p className="font-mono text-sm">ID de dataset: {review.sourceKey}</p>
              <p>
                Última consulta: {localDateTime(review.observedAt)}
                {" · "}HTTP {review.httpStatus ?? "sin respuesta"}
              </p>
              <p>Señal detectada: {localDateTime(review.lastChangeAt)}.</p>
              <OfficialSourceLink href={review.datasetUrl} className="font-semibold text-[var(--green)] underline underline-offset-4">
                Revisar dataset oficial
              </OfficialSourceLink>
            </li>
          ))}
        </ul>
      )}
      <h2 className="mt-10 text-2xl font-semibold">Propuestas de oportunidades sin verificar</h2>
      <p className="mt-2">
        Los registros de esta cola son candidatos extraídos de fuentes oficiales o metadatos de Datos.gov.co.
        No son oportunidades verificadas, no cambian estados y no se publican en el catálogo sin revisión humana.
      </p>
      {manualCandidates.length > 0 ? (
        <ul className="mt-4 divide-y divide-[var(--line)]">
          {manualCandidates.map((candidate) => (
            <li key={candidate.candidateId} className="grid gap-2 py-4">
              <h3 className="text-xl font-semibold">{candidate.title}</h3>
              <p>
                Revisión humana pendiente · beneficio permanente/continuo · estado de postulación desconocido
                {" · "}clasificación: {candidate.candidateClass.replaceAll("_", " ")}
                {" · "}sin licencia de reutilización asumida
              </p>
              <p>Entidad: {candidate.entity} · elegibilidad: {candidate.eligibilitySummary}</p>
              <p>Fecha publicada/actualizada en la fuente: {candidate.sourceDate ?? "No publicada"} · observado: {candidate.observedOn}</p>
              <ul className="list-disc space-y-1 pl-6 text-sm">
                {candidate.evidence.map((quote) => <li key={quote}>Evidencia: “{quote}”</li>)}
              </ul>
              <OfficialSourceLink href={candidate.sourceUrl} className="font-semibold text-[var(--green)] underline underline-offset-4">
                Revisar fuente oficial
              </OfficialSourceLink>
            </li>
          ))}
        </ul>
      ) : null}
      {discoveryQueue.kind === "unconfigured" ? (
        <p className="directory-notice mt-4">
          La cola de propuestas no está disponible en este entorno. Requiere la migración local 0019.
        </p>
      ) : discoveryQueue.reviews.length === 0 ? (
        <p className="directory-notice mt-4">No hay propuestas del descubridor para revisar.</p>
      ) : (
        <ul className="mt-4 divide-y divide-[var(--line)]">
          {discoveryQueue.reviews.map((review) => (
            <li key={`${review.sourceKey}-${review.updatedAt.toISOString()}`} className="grid gap-2 py-4">
              <h3 className="text-xl font-semibold">{review.title}</h3>
              <p>
                Estado: {review.status === "needs_review"
                  ? "requiere verificación humana"
                  : review.status === "blocked_quota"
                    ? "bloqueado por cuota o autenticación"
                    : review.status === "timed_out"
                      ? "tiempo de espera agotado"
                      : review.status === "invalid_output"
                        ? "salida inválida o duplicada"
                        : review.status}
                {" · "}{review.license === "No se presume licencia"
                  ? "hechos y citas solamente; no se presume licencia de reutilización"
                  : `licencia declarada: ${review.license}`}
                {review.isComplete ? " · campos completos con citas; no verificados" : " · información incompleta/no respaldada"}
              </p>
              {review.errorCode ? <p>Código de diagnóstico: {review.errorCode}</p> : null}
              <p className="text-sm">{review.sourceExcerpt}</p>
              {review.proposal ? (
                <dl className="grid gap-1 text-sm">
                  <div><dt className="inline font-semibold">Nombre propuesto: </dt><dd className="inline">{review.proposal.name ?? "No publicado en los metadatos"}</dd></div>
                  <div><dt className="inline font-semibold">Entidad: </dt><dd className="inline">{review.proposal.entity ?? "No publicada en los metadatos"}</dd></div>
                  <div><dt className="inline font-semibold">Clasificación: </dt><dd className="inline">{review.proposal.candidateClass.replaceAll("_", " ")}</dd></div>
                  <div><dt className="inline font-semibold">Tipo de programa: </dt><dd className="inline">{review.proposal.programMode.replaceAll("_", " ")}</dd></div>
                  <div><dt className="inline font-semibold">Postulación: </dt><dd className="inline">{review.proposal.applicationStatus.replaceAll("_", " ")}</dd></div>
                  <div><dt className="inline font-semibold">Edición: </dt><dd className="inline">{review.proposal.editionIdentifier ?? "No publicada en los metadatos"}</dd></div>
                  <div><dt className="inline font-semibold">Apertura: </dt><dd className="inline">{review.proposal.opensOn ?? "No publicada en los metadatos"}</dd></div>
                  <div><dt className="inline font-semibold">Cierre/huso horario: </dt><dd className="inline">{review.proposal.closesAt ?? "No publicado en los metadatos"} / {review.proposal.timeZone ?? "No publicado"}</dd></div>
                  <div><dt className="inline font-semibold">Requisitos: </dt><dd className="inline">{review.proposal.requirementsSummary ?? "No publicados en los metadatos"}</dd></div>
                  <div><dt className="inline font-semibold">Tipo/cobertura: </dt><dd className="inline">{review.proposal.benefitType ?? "No publicado"} / {review.proposal.coverageSummary ?? "No publicada"}</dd></div>
                  <div><dt className="inline font-semibold">Fecha de la fuente: </dt><dd className="inline">{review.proposal.sourceDate ?? "No publicada"}</dd></div>
                  <div><dt className="inline font-semibold">Confianza propuesta: </dt><dd className="inline">{review.proposal.confidence}</dd></div>
                  <div><dt className="inline font-semibold">Observado: </dt><dd className="inline">{review.proposal.observedAt}</dd></div>
                  <div><dt className="inline font-semibold">Alertas: </dt><dd className="inline">{review.proposal.errorFlags.join(", ") || "ninguna; requiere verificación humana de todos modos"}</dd></div>
                  {review.proposal.evidence.map(({ field, quote }, index) => (
                    <div key={`${field}-${index}`}>
                      <dt className="inline font-semibold">Cita para {field}: </dt>
                      <dd className="inline">“{quote}”</dd>
                    </div>
                  ))}
                </dl>
              ) : null}
              <OfficialSourceLink href={review.sourceUrl} className="font-semibold text-[var(--green)] underline underline-offset-4">
                Revisar fuente oficial
              </OfficialSourceLink>
            </li>
          ))}
        </ul>
      )}
      <h2 className="mt-10 text-2xl font-semibold">Pistas que requieren confirmación</h2>
      <p className="mt-2">
        Estas pistas no se cuentan como nuevas oportunidades: pueden estar desactualizadas o coincidir con una edición ya catalogada.
      </p>
      <ul className="mt-4 divide-y divide-[var(--line)]">
        {officialProgramLeads.map((lead) => (
          <li key={lead.leadId} className="grid gap-2 py-4">
            <h3 className="text-lg font-semibold">{lead.title}</h3>
            <p>{lead.reasonForReview}</p>
            <p>Fecha de fuente: {lead.sourceDate ?? "No publicada"} · observado: {lead.observedOn}</p>
            {lead.relatedCatalogKey ? <p>Posible coincidencia: {lead.relatedCatalogKey} (no crear duplicado).</p> : null}
            <ul className="list-disc space-y-1 pl-6 text-sm">
              {lead.evidence.map((quote) => <li key={quote}>Evidencia: “{quote}”</li>)}
            </ul>
            <OfficialSourceLink href={lead.sourceUrl} className="font-semibold text-[var(--green)] underline underline-offset-4">
              Revisar fuente oficial
            </OfficialSourceLink>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-base">
        Esta página no permite cerrar señales ni modificar el catálogo. Verifica los metadatos en el dataset original antes de proponer cualquier cambio.
        {" "}Para registrar una decisión con el permiso de escritura del repositorio, usa el{" "}
        <a
          href="https://github.com/Andr3sPA/detector_subsidios/actions/workflows/source-sync.yml"
          className="font-semibold text-[var(--green)] underline underline-offset-4"
        >
          workflow restringido de revisión en GitHub Actions
        </a>
        .
      </p>
    </SectionPage>
  );
}
