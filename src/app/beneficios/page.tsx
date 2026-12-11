import Link from "next/link";
import {
  coverageLabel,
  findRoundFacts,
  latestOfficialStatusObservation,
  officialStatusObservationLabels,
  roundHref,
  territoryLabels,
  topicLabels,
} from "../../services/round-facts";
import { calendarDate, localDateTime, officialLink } from "../../services/round-display";
import { loadDirectory } from "../../services/directory";
import { calendarHref } from "../../services/opportunity-calendar";
import { benefitTypeLabels, directoryHref, directoryPageSize, directorySortLabels, directoryStatusFilterLabels, directoryStatusLabels, readDirectoryFilters } from "../../services/directory-filters";
import { OfficialSourceLink } from "../../components/official-source-link";

export const metadata = { title: "Directorio de beneficios" };

export default async function Page({ searchParams }: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
} = {}) {
  const filters = readDirectoryFilters(await searchParams ?? {});
  const invalidRange = filters.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo;
  const directory = invalidRange ? { kind: "invalid-range" } as const : await loadDirectory(filters);
  const activeFilters = [
    ["query", filters.query && `Búsqueda: ${filters.query}`],
    ["status", filters.status && directoryStatusFilterLabels[filters.status]],
    ["benefitType", filters.benefitType && benefitTypeLabels[filters.benefitType]],
    ["sort", filters.sort && `Orden: ${directorySortLabels[filters.sort]}`],
    ["topic", filters.topic && topicLabels[filters.topic]],
    ["territory", filters.territory && territoryLabels[filters.territory]],
    ["dateFrom", filters.dateFrom && `Desde ${calendarDate(filters.dateFrom)}`],
    ["dateTo", filters.dateTo && `Hasta ${calendarDate(filters.dateTo)}`],
  ] as const;
  const isFiltered = activeFilters.some(([, label]) => Boolean(label));
  const page = filters.page ?? 1;
  const offset = (page - 1) * directoryPageSize;

  return (
    <>
      <header className="directory-heading">
        <p className="eyebrow">Convocatorias y programas en Colombia</p>
        <h1 className="display-title">{metadata.title}</h1>
        <p>Busca por tema, cobertura o modalidad. Cada edición enlaza a la entidad que la publicó.</p>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 font-semibold text-[var(--green)]">
          <a href="#resultados" className="underline underline-offset-4">Ir a los resultados</a>
          <Link href="/transferencias" className="underline underline-offset-4">Ver transferencias y apoyos económicos</Link>
          {!filters.status && (
            <Link href={`${directoryHref({ ...filters, status: "accepting" }, 1)}#resultados`} prefetch={false} className="underline underline-offset-4">
              Ver {directoryStatusFilterLabels.accepting.toLocaleLowerCase("es-CO")}
            </Link>
          )}
          <Link href={calendarHref(undefined, filters)} prefetch={false} className="underline underline-offset-4">
            {filters.topic || filters.territory ? "Ver fechas por tema y cobertura" : "Ver calendario de oportunidades"}
          </Link>
        </div>
      </header>
      {(directory.kind === "empty" || directory.kind === "ready") && (
        <nav aria-label="Explorar oportunidades por estado" className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Link href="/beneficios?estado=open#resultados" prefetch={false} className="topic-card topic-education">
            <h2 className="font-semibold">Abiertas según fechas</h2>
            <p className="text-sm">{directory.counts.open} · No confirma que el formulario siga disponible.</p>
          </Link>
          <Link href="/beneficios?estado=closing_day#resultados" prefetch={false} className="topic-card topic-business">
            <h2 className="font-semibold">Cierre hoy</h2>
            <p className="text-sm">{directory.counts.closingToday} · Verifica la hora en la fuente oficial.</p>
          </Link>
          <Link href="/beneficios?estado=scheduled#resultados" prefetch={false} className="topic-card topic-housing">
            <h2 className="font-semibold">Próximas aperturas</h2>
            <p className="text-sm">{directory.counts.upcoming}</p>
          </Link>
          <Link href="/beneficios?estado=recently_closed&orden=deadline_desc#resultados" prefetch={false} className="topic-card topic-sources">
            <h2 className="font-semibold">Cerradas · 30 días</h2>
            <p className="text-sm">{directory.counts.recentlyClosed} · No disponibles para postular.</p>
          </Link>
          <Link href="/beneficios#resultados" prefetch={false} className="topic-card topic-education">
            <h2 className="font-semibold">Todo el directorio</h2>
            <p className="text-sm">{directory.counts.total} ediciones publicadas</p>
          </Link>
          <p className="text-sm text-[var(--muted)] sm:col-span-2 lg:col-span-5">
            Conteos del catálogo publicado, calculados con las fechas registradas en cada edición; la cobertura de oportunidades en Colombia es parcial.
          </p>
        </nav>
      )}
      <div className="directory-grid">
      <form key={JSON.stringify(filters)} id="filtros" tabIndex={-1} action="/beneficios#resultados" method="get" className="directory-filters scroll-mt-4" aria-label="Filtros del directorio">
        <h2>Filtra tu búsqueda</h2>
        <label className="flex min-w-48 flex-1 flex-col gap-1 font-medium">
          Programa, entidad, edición o población
          <input name="q" defaultValue={filters.query} maxLength={100} className="rounded-lg border border-[var(--line)] px-3 py-2" />
        </label>
        <label className="flex min-w-0 max-w-full flex-col gap-1 font-medium">
          Estado
          <select name="estado" defaultValue={filters.status ?? ""} className="max-w-full rounded-lg border border-[var(--line)] px-3 py-2">
            <option value="">Todos</option>
            {Object.entries(directoryStatusFilterLabels).map(([value, label]) => (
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
        <label>Ordenar por
          <select name="orden" defaultValue={filters.sort ?? ""}>
            <option value="">Recomendado</option>
            {Object.entries(directorySortLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label>Tema
          <select name="tema" defaultValue={filters.topic ?? ""}>
            <option value="">Todos</option>
            {Object.entries(topicLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label>Cobertura
          <select name="territorio" defaultValue={filters.territory ?? ""}>
            <option value="">Todos</option>
            {Object.entries(territoryLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <fieldset className="grid gap-2">
          <legend className="font-semibold">Fechas de apertura o cierre</legend>
          <label>
            Desde
            <input type="date" name="fecha_desde" defaultValue={filters.dateFrom} aria-invalid={invalidRange || undefined} aria-describedby={invalidRange ? "rango-invalido" : undefined} />
          </label>
          <label>
            Hasta
            <input type="date" name="fecha_hasta" defaultValue={filters.dateTo} aria-invalid={invalidRange || undefined} aria-describedby={invalidRange ? "rango-invalido" : undefined} />
          </label>
        </fieldset>
        <button className="filter-submit">Buscar</button>
        {isFiltered && <Link href="/beneficios" prefetch={false} className="px-2 py-2 underline">Limpiar filtros</Link>}
      </form>
      <section id="resultados" tabIndex={-1} aria-labelledby="titulo-resultados" className="directory-results scroll-mt-4">
      <h2 id="titulo-resultados" className="mb-2 text-xl font-bold">Resultados</h2>
      {isFiltered && (
        <ul aria-label="Filtros aplicados" className="mb-4 flex flex-wrap gap-2">
          {activeFilters.map(([field, label]) => label && (
            <li key={field} className="max-w-full">
              <Link
                href={`${directoryHref({ ...filters, [field]: field === "query" ? "" : undefined }, 1)}#resultados`}
                prefetch={false}
                aria-label={`Quitar filtro: ${label}`}
                className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-lg border border-[var(--line)] px-3 py-1 text-sm font-semibold text-[var(--green)]"
              >
                <span className="break-all">{label}</span>
                <span aria-hidden="true">×</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {directory.kind === "invalid-range" && (
        <p id="rango-invalido" className="directory-notice">La fecha «Desde» debe ser anterior o igual a «Hasta». Corrige las fechas o quita uno de los filtros de fecha.</p>
      )}
      {directory.kind === "unavailable" && (
        <p className="directory-notice">El directorio no está disponible en este momento. Intenta de nuevo más tarde.</p>
      )}
      {directory.kind === "empty" && (
        <p className="directory-notice">{page > 1 ? "No hay resultados en esta página." : isFiltered ? "No hay resultados para estos filtros." : "Aún no hay programas verificados. El directorio mostrará oportunidades cuando termine la primera importación de fuentes oficiales."}</p>
      )}
      {(directory.kind === "invalid-range" || (directory.kind === "empty" && page === 1 && isFiltered)) && (
        <a href="#filtros" className="mt-2 inline-flex min-h-11 items-center font-semibold text-[var(--green)] underline underline-offset-4">Ajustar filtros</a>
      )}
      {directory.kind === "ready" && (
        <>
        <p className="mb-3 text-sm text-[var(--muted)]">
          {directory.rounds.length === 1
            ? "Mostrando 1 convocatoria en esta página."
            : `Mostrando las convocatorias ${offset + 1} a ${offset + directory.rounds.length}.`}
        </p>
        <ul className="round-list">
          {directory.rounds.map((round) => {
            const url = officialLink(round.sourceUrl);
            const facts = findRoundFacts(round.programSlug, round.edition);
            const observation = latestOfficialStatusObservation(facts?.officialStatusObservations);
            const detail = roundHref(round.programSlug, round.edition);
            return (
              <li key={`${round.programSlug}:${round.edition}`} className="round-card">
                <span className="state-label" data-state={round.status}>
                  {round.status === "open" ? facts?.statusLabel ?? directoryStatusLabels[round.status] : directoryStatusLabels[round.status]}
                </span>
                {facts?.statusDisclaimer && <p className="text-sm">{facts.statusDisclaimer}</p>}
                {observation && (
                  <p className="text-sm">
                    <strong>Observación oficial registrada:</strong>{" "}
                    {officialStatusObservationLabels[observation.status]} según consulta del {calendarDate(observation.observedOn)}.
                    {" "}Es un registro manual puntual: no confirma que el formulario siga operando ni reemplaza el estado calculado por fechas.{" "}
                    <OfficialSourceLink href={observation.sourceUrl} className="font-semibold text-[var(--green)] underline underline-offset-4">
                      Ver observación oficial
                    </OfficialSourceLink>
                  </p>
                )}
                <h3 className="directory-round-title"><Link href={detail} prefetch={false}>{round.programName} · {round.edition}</Link></h3>
                <p className="round-meta">{round.entityName}{facts && ` · ${coverageLabel(facts.territories)}`}</p>
                {facts && <p className="mt-2">{facts.summary}</p>}
                <p>{round.benefitType ? benefitTypeLabels[round.benefitType] : "Tipo de beneficio no publicado"}</p>
                <dl className="my-2 text-base">
                  <div><dt className="inline font-medium">Apertura </dt><dd className="inline">{round.opensAt ? localDateTime(round.opensAt) + " (hora de Colombia)" : round.opensOn ? calendarDate(round.opensOn) : "No publicada"}</dd></div>
                  <div><dt className="inline font-medium">Cierre </dt><dd className="inline">{round.closesAt ? localDateTime(round.closesAt) + " (hora de Colombia)" : round.closesOn ? calendarDate(round.closesOn) : "No publicada"}</dd></div>
                  {round.lastVerifiedAt && (
                    <div><dt className="inline font-medium">Última verificación </dt><dd className="inline">{localDateTime(round.lastVerifiedAt)}</dd></div>
                  )}
                </dl>
                <Link href={detail} prefetch={false} className="mr-4 font-semibold text-[var(--green)] underline underline-offset-4">Ver ficha</Link>
                {url
                  ? <OfficialSourceLink href={url} className="font-medium text-[var(--green)] underline underline-offset-4">Ver fuente oficial</OfficialSourceLink>
                  : <p className="text-sm">Fuente oficial no enlazada: el destino no cumple las condiciones de seguridad.</p>}
              </li>
            );
          })}
        </ul>
        </>
      )}
      {(directory.kind === "ready" || directory.kind === "empty") && (page > 1 || (directory.kind === "ready" && directory.hasNext)) && (
        <nav aria-label="Páginas del directorio" className="mt-6 flex flex-wrap items-center gap-4 border-t border-[var(--line)] pt-4 text-base">
          {page > 1 && <Link href={`${directoryHref(filters, page - 1)}#resultados`} prefetch={false} className="underline">Anterior</Link>}
          <span>Página {page}</span>
          {page > 2 && directory.kind === "empty" && <Link href={`${directoryHref(filters, 1)}#resultados`} prefetch={false} className="underline">Primera página</Link>}
          {directory.kind === "ready" && directory.hasNext && <Link href={`${directoryHref(filters, page + 1)}#resultados`} prefetch={false} className="underline">Siguiente</Link>}
        </nav>
      )}
      </section>
      </div>
    </>
  );
}
