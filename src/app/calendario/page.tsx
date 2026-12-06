import Link from "next/link";
import { roundHref, territoryLabels, topicLabels } from "../../services/round-facts";
import { directoryHref, readRoundScope } from "../../services/directory-filters";
import { calendarDate } from "../../services/round-display";
import { calendarHref, calendarMonthLabel, groupCalendarDays, loadCalendar, readCalendarMonth, shiftCalendarMonth, type CalendarFilters } from "../../services/opportunity-calendar";
import { calendarDownload } from "../../services/calendar-download";

export const metadata = { title: "Calendario de oportunidades" };
const calendarTime = new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", timeStyle: "short" });

export default async function Page({ searchParams }: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
} = {}) {
  const now = new Date();
  const params = await searchParams ?? {};
  const month = readCalendarMonth(params.mes, now);
  const kind = params.evento === "opening" || params.evento === "closing" ? params.evento : undefined;
  const filters: CalendarFilters = { ...readRoundScope(params), kind };
  const activeFilters = [
    ["topic", filters.topic && topicLabels[filters.topic]],
    ["territory", filters.territory && territoryLabels[filters.territory]],
    ["kind", kind && (kind === "opening" ? "Aperturas" : "Cierres")],
  ] as const;
  const filtered = activeFilters.some(([, label]) => Boolean(label));
  const currentMonth = readCalendarMonth(undefined, now);
  const calendar = await loadCalendar(month, now, filters);
  const days = calendar.kind === "ready" ? groupCalendarDays(calendar.events) : [];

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
      {filtered && (
        <ul aria-label="Filtros aplicados" className="mb-4 flex flex-wrap gap-2">
          {activeFilters.map(([field, label]) => label && (
            <li key={field}>
              <Link
                href={calendarHref(month, { ...filters, [field]: undefined })}
                prefetch={false}
                aria-label={`Quitar filtro: ${label}`}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--line)] px-3 py-1 text-sm font-semibold text-[var(--green)]"
              >
                {label} <span aria-hidden="true">×</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {calendar.kind === "unavailable" && <p className="directory-notice">El calendario no está disponible en este momento.</p>}
      {calendar.kind === "ready" && (days.length === 0 ? (
        <p className="directory-notice">{filtered ? "No hay fechas para estos filtros en este mes." : "Aún no hay fechas verificadas para este mes."}</p>
      ) : (
        <div className="grid gap-6">
          {days.length > 1 && (
            <nav aria-label="Días con fechas verificadas" className="directory-notice">
              <p className="mb-2 font-bold">Ir a un día</p>
              <ul className="flex flex-wrap gap-2">
                {days.map(([day]) => (
                  <li key={day}>
                    <a href={`#dia-${day}`} aria-label={calendarDate(day)} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border border-current font-semibold text-[var(--green)] underline">
                      <time dateTime={day}>{Number(day.slice(-2))}</time>
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          )}
          {days.map(([day, events]) => (
            <section key={day} aria-labelledby={`dia-${day}`}>
              <h3 id={`dia-${day}`} className="mb-2 text-lg font-bold"><time dateTime={day}>{calendarDate(day)}</time></h3>
              <ul className="round-list">
                {events.map((event) => {
                  const { round, kind, time } = event;
                  const attachment = calendarDownload(event, now);
                  return (
                    <li key={`${round.programSlug}:${round.edition}:${kind}`} className="round-card">
                      <span className="state-label">{kind === "opening" ? "Apertura" : "Cierre"}</span>
                      <h4 className="my-2 text-lg font-bold"><Link href={roundHref(round.programSlug, round.edition)} prefetch={false} className="underline underline-offset-4">{round.programName} · {round.edition}</Link></h4>
                      <p>{time ? <time dateTime={time.toISOString()}>{calendarTime.format(time)} (hora de Colombia)</time> : "Hora sin confirmar"}</p>
                      <p className="round-meta">{round.entityName}</p>
                      {attachment && <a href={attachment.href} download={attachment.filename} aria-label={`Descargar fecha: ${attachment.summary}`} className="mt-2 inline-block font-semibold text-[var(--green)] underline underline-offset-4">Descargar fecha (.ics)</a>}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      ))}
    </>
  );
}
