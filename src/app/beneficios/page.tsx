import { SectionPage } from "../../components/section-page";
import { loadDirectory } from "../../services/directory";

export const metadata = { title: "Directorio de beneficios" };
export const dynamic = "force-dynamic";

const statusLabel = {
  scheduled: "Próxima apertura",
  opening_day: "Apertura hoy · horario por confirmar",
  open: "Inscripciones abiertas",
  closing_day: "Cierre hoy · horario por confirmar",
  closed: "Cerrada",
};

const dateFormatter = new Intl.DateTimeFormat("es-CO", {
  timeZone: "UTC", dateStyle: "long",
});
const dateTimeFormatter = new Intl.DateTimeFormat("es-CO", {
  timeZone: "America/Bogota", dateStyle: "long", timeStyle: "short",
});

function officialLink(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

export default async function Page() {
  const directory = await loadDirectory();

  return (
    <SectionPage title={metadata.title}>
      {directory.kind === "unavailable" && (
        <p>El directorio no está disponible en este momento. Intenta de nuevo más tarde.</p>
      )}
      {directory.kind === "empty" && (
        <p>Aún no hay programas verificados. El directorio mostrará oportunidades cuando termine la primera importación de fuentes oficiales.</p>
      )}
      {directory.kind === "ready" && (
        <ul className="divide-y divide-[var(--line)]">
          {directory.rounds.map((round) => {
            const url = officialLink(round.sourceUrl);
            return (
              <li key={`${round.programSlug}:${round.edition}`} className="py-5 first:pt-0 last:pb-0">
                <h2 className="font-semibold text-[var(--green)]">{round.programName} · {round.edition}</h2>
                <p>{round.entityName}</p>
                {round.benefitType === "forgivable_credit" && <p>Crédito condonable</p>}
                {round.benefitType === "financing" && <p>Financiación</p>}
                <p className="mt-2 font-medium">{statusLabel[round.status]}</p>
                <dl className="my-2 text-base">
                  <div><dt className="inline font-medium">Apertura </dt><dd className="inline">{dateFormatter.format(new Date(round.opensOn))}</dd></div>
                  <div><dt className="inline font-medium">Cierre </dt><dd className="inline">{round.closesAt ? dateTimeFormatter.format(round.closesAt) + " (hora de Colombia)" : round.closesOn && dateFormatter.format(new Date(round.closesOn))}</dd></div>
                  {round.lastVerifiedAt && (
                    <div><dt className="inline font-medium">Última verificación </dt><dd className="inline">{dateTimeFormatter.format(round.lastVerifiedAt)}</dd></div>
                  )}
                </dl>
                {url && <a href={url} className="font-medium text-[var(--green)] underline underline-offset-4">Ver fuente oficial</a>}
              </li>
            );
          })}
        </ul>
      )}
    </SectionPage>
  );
}
