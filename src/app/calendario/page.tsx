import Link from "next/link";
import { roundHref } from "../../services/round-facts";
import { calendarDate, localDateTime } from "../../services/round-display";
import { calendarMonthLabel, loadCalendar, readCalendarMonth, shiftCalendarMonth } from "../../services/opportunity-calendar";

export const metadata = { title: "Calendario de oportunidades" };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: {
  searchParams?: Promise<{ mes?: string | string[] }>;
} = {}) {
  const now = new Date();
  const month = readCalendarMonth((await searchParams)?.mes, now);
  const currentMonth = readCalendarMonth(undefined, now);
  const calendar = await loadCalendar(month, now);

  return (
    <>
      <header className="directory-heading">
        <p className="eyebrow">Fechas oficiales</p>
        <h1 className="display-title">{metadata.title}</h1>
        <p>Consulta las aperturas y cierres publicados por las entidades responsables.</p>
      </header>
      <nav aria-label="Mes del calendario" className="directory-notice mb-5 flex flex-wrap items-center gap-5">
        {month !== "1000-01" && <Link href={`/calendario?mes=${shiftCalendarMonth(month, -1)}`} className="underline">Mes anterior</Link>}
        <h2 className="font-bold capitalize">{calendarMonthLabel(month)}</h2>
        {month !== "9999-12" && <Link href={`/calendario?mes=${shiftCalendarMonth(month, 1)}`} className="underline">Mes siguiente</Link>}
        {month !== currentMonth && <Link href="/calendario" className="underline">Mes actual</Link>}
      </nav>
      {calendar.kind === "unavailable" && <p className="directory-notice">El calendario no está disponible en este momento.</p>}
      {calendar.kind === "ready" && (calendar.events.length === 0 ? (
        <p className="directory-notice">Aún no hay fechas verificadas para este mes.</p>
      ) : (
        <ul className="round-list">
          {calendar.events.map(({ round, kind, day, time }) => (
            <li key={`${round.programSlug}:${round.edition}:${kind}`} className="round-card">
              <span className="state-label">{kind === "opening" ? "Apertura" : "Cierre"}</span>
              <h3 className="my-2 text-lg font-bold"><Link href={roundHref(round.programSlug, round.edition)} className="underline underline-offset-4">{round.programName} · {round.edition}</Link></h3>
              <p>{time ? localDateTime(time) + " (hora de Colombia)" : day && calendarDate(day) + " · hora sin confirmar"}</p>
              <p className="round-meta">{round.entityName}</p>
            </li>
          ))}
        </ul>
      ))}
    </>
  );
}
