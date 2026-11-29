import Link from "next/link";
import { roundHref, territoryLabels, topicLabels } from "../../services/round-facts";
import { directoryHref, readRoundScope } from "../../services/directory-filters";
import { calendarDate, localDateTime } from "../../services/round-display";
import { calendarHref, calendarMonthLabel, loadCalendar, readCalendarMonth, shiftCalendarMonth, type CalendarFilters } from "../../services/opportunity-calendar";
import { calendarDownload } from "../../services/calendar-download";

export const metadata = { title: "Calendario de oportunidades" };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
} = {}) {
  const now = new Date();
  const params = await searchParams ?? {};
  const month = readCalendarMonth(params.mes, now);
  const kind = params.evento === "opening" || params.evento === "closing" ? params.evento : undefined;
  const filters: CalendarFilters = { ...readRoundScope(params), kind };
  const filtered = Boolean(filters.topic || filters.territory || filters.kind);
  const currentMonth = readCalendarMonth(undefined, now);
  const calendar = await loadCalendar(month, now, filters);

  return (
    <>
      <header className="directory-heading">
        <p className="eyebrow">Fechas oficiales</p>
        <h1 className="display-title">{metadata.title}</h1>
        <p>Consulta las aperturas y cierres publicados por las entidades responsables.</p>
        <Link href={directoryHref({ query: "", topic: filters.topic, territory: filters.territory }, 1)} prefetch={false} className="mt-3 inline-block font-semibold text-[var(--green)] underline underline-offset-4">
          {filters.topic || filters.territory ? "Ver convocatorias por tema y cobertura" : "Ver directorio de beneficios"}
        </Link>
      </header>
      <nav aria-label="Mes del calendario" className="directory-notice mb-5 flex flex-wrap items-center gap-5">
        {month !== "1000-01" && <Link href={calendarHref(shiftCalendarMonth(month, -1), filters)} prefetch={false} className="underline">Mes anterior</Link>}
        <h2 className="font-bold capitalize">{calendarMonthLabel(month)}</h2>
        {month !== "9999-12" && <Link href={calendarHref(shiftCalendarMonth(month, 1), filters)} prefetch={false} className="underline">Mes siguiente</Link>}
        {month !== currentMonth && <Link href={calendarHref(undefined, filters)} prefetch={false} className="underline">Mes actual</Link>}
      </nav>
      <form key={calendarHref(month, filters)} action="/calendario" method="get" aria-label="Filtros del calendario" className="directory-filters mb-5 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto] lg:items-end">
        <input type="hidden" name="mes" value={month} />
        <label>Tema
          <select name="tema" defaultValue={filters.topic ?? ""}>
            <option value="">Todos</option>
            {Object.entries(topicLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label>Cobertura
          <select name="territorio" defaultValue={filters.territory ?? ""}>
            <option value="">Todas</option>
            {Object.entries(territoryLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label>Tipo de fecha
          <select name="evento" defaultValue={filters.kind ?? ""}>
            <option value="">Aperturas y cierres</option>
            <option value="opening">Aperturas</option>
            <option value="closing">Cierres</option>
          </select>
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <button className="filter-submit" type="submit">Filtrar fechas</button>
          {filtered && <Link href={calendarHref(month)} prefetch={false} className="underline">Limpiar filtros</Link>}
        </div>
      </form>
      {calendar.kind === "unavailable" && <p className="directory-notice">El calendario no está disponible en este momento.</p>}
      {calendar.kind === "ready" && (calendar.events.length === 0 ? (
        <p className="directory-notice">{filtered ? "No hay fechas para estos filtros en este mes." : "Aún no hay fechas verificadas para este mes."}</p>
      ) : (
        <ul className="round-list">
          {calendar.events.map((event) => {
            const { round, kind, day, time } = event;
            const attachment = calendarDownload(event, now);
            return (
              <li key={`${round.programSlug}:${round.edition}:${kind}`} className="round-card">
                <span className="state-label">{kind === "opening" ? "Apertura" : "Cierre"}</span>
                <h3 className="my-2 text-lg font-bold"><Link href={roundHref(round.programSlug, round.edition)} className="underline underline-offset-4">{round.programName} · {round.edition}</Link></h3>
                <p>{time ? localDateTime(time) + " (hora de Colombia)" : day && calendarDate(day) + " · hora sin confirmar"}</p>
                <p className="round-meta">{round.entityName}</p>
                {attachment && <a href={attachment.href} download={attachment.filename} aria-label={`Descargar fecha: ${attachment.summary}`} className="mt-2 inline-block font-semibold text-[var(--green)] underline underline-offset-4">Descargar fecha (.ics)</a>}
              </li>
            );
          })}
        </ul>
      ))}
    </>
  );
}
