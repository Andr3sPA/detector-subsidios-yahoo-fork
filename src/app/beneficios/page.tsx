import { SectionPage } from "../../components/section-page";
import Link from "next/link";
import { loadDirectory } from "../../services/directory";
import { benefitTypeLabels, directoryHref, directoryStatusLabels, readDirectoryFilters } from "../../services/directory-filters";

export const metadata = { title: "Directorio de beneficios" };
export const dynamic = "force-dynamic";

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

export default async function Page({ searchParams }: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
} = {}) {
  const filters = readDirectoryFilters(await searchParams ?? {});
  const directory = await loadDirectory(filters);
  const isFiltered = Boolean(filters.query || filters.status || filters.benefitType);
  const page = filters.page ?? 1;

  return (
    <SectionPage title={metadata.title}>
      <form key={JSON.stringify(filters)} action="/beneficios" method="get" className="mb-6 flex flex-wrap items-end gap-3 text-base">
        <label className="flex min-w-48 flex-1 flex-col gap-1 font-medium">
          Programa, entidad o edición
          <input name="q" defaultValue={filters.query} maxLength={100} className="rounded-lg border border-[var(--line)] px-3 py-2" />
        </label>
        <label className="flex min-w-0 max-w-full flex-col gap-1 font-medium">
          Estado
          <select name="estado" defaultValue={filters.status ?? ""} className="max-w-full rounded-lg border border-[var(--line)] px-3 py-2">
            <option value="">Todos</option>
            {Object.entries(directoryStatusLabels).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
        <label className="flex min-w-0 max-w-full flex-col gap-1 font-medium">
          Tipo de beneficio
          <select name="tipo" defaultValue={filters.benefitType ?? ""} className="max-w-full rounded-lg border border-[var(--line)] px-3 py-2">
            <option value="">Todos</option>
            {Object.entries(benefitTypeLabels).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
        <button className="rounded-lg bg-[var(--green)] px-4 py-2 font-semibold text-white">Buscar</button>
        {isFiltered && <Link href="/beneficios" className="px-2 py-2 underline">Limpiar filtros</Link>}
      </form>
      {directory.kind === "unavailable" && (
        <p>El directorio no está disponible en este momento. Intenta de nuevo más tarde.</p>
      )}
      {directory.kind === "empty" && (
        <p>{page > 1 ? "No hay resultados en esta página." : isFiltered ? "No hay resultados para estos filtros." : "Aún no hay programas verificados. El directorio mostrará oportunidades cuando termine la primera importación de fuentes oficiales."}</p>
      )}
      {directory.kind === "ready" && (
        <ul className="divide-y divide-[var(--line)]">
          {directory.rounds.map((round) => {
            const url = officialLink(round.sourceUrl);
            return (
              <li key={`${round.programSlug}:${round.edition}`} className="py-5 first:pt-0 last:pb-0">
                <h2 className="font-semibold text-[var(--green)]">{round.programName} · {round.edition}</h2>
                <p>{round.entityName}</p>
                {round.benefitType && <p>{benefitTypeLabels[round.benefitType]}</p>}
                <p className="mt-2 font-medium">{directoryStatusLabels[round.status]}</p>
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
      {directory.kind !== "unavailable" && (page > 1 || (directory.kind === "ready" && directory.hasNext)) && (
        <nav aria-label="Páginas del directorio" className="mt-6 flex flex-wrap items-center gap-4 border-t border-[var(--line)] pt-4 text-base">
          {page > 1 && <Link href={directoryHref(filters, page - 1)} className="underline">Anterior</Link>}
          <span>Página {page}</span>
          {page > 2 && directory.kind === "empty" && <Link href={directoryHref(filters, 1)} className="underline">Primera página</Link>}
          {directory.kind === "ready" && directory.hasNext && <Link href={directoryHref(filters, page + 1)} className="underline">Siguiente</Link>}
        </nav>
      )}
    </SectionPage>
  );
}
