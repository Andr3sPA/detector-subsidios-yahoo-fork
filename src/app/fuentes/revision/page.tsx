import { OfficialSourceLink } from "../../../components/official-source-link";
import { SectionPage } from "../../../components/section-page";
import { connectDatabase } from "../../../db";
import { listPendingSourceMonitorReviews } from "../../../repositories/source-monitor";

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
  const queue = process.env.DATABASE_URL?.trim()
    ? await listPendingSourceMonitorReviews(connectDatabase())
    : { kind: "unconfigured" as const };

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
