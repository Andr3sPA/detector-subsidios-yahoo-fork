import { unstable_cache } from "next/cache";
import { connectDatabase } from "../db";
import { listCalendarRounds } from "../repositories/program-rounds";
import type { RoundScope } from "./directory-filters";
import { colombianDay } from "./round-display";

const monthName = new Intl.DateTimeFormat("es-CO", {
  month: "long", year: "numeric", timeZone: "UTC",
});
const calendarNameOrder = new Intl.Collator("es-CO");

export type CalendarEventKind = "opening" | "closing";
export type CalendarFilters = RoundScope & { kind?: CalendarEventKind };

export function readCalendarMonth(value: unknown, now: Date) {
  return typeof value === "string" && /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(value)
    ? value
    : colombianDay(now).slice(0, 7);
}

export function shiftCalendarMonth(month: string, delta: number) {
  const date = new Date(`${month}-01T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + delta);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function calendarMonthLabel(month: string) {
  return monthName.format(new Date(`${month}-01T00:00:00Z`));
}

export function calendarHref(month?: string, filters: CalendarFilters = {}) {
  const query = new URLSearchParams();
  if (month) query.set("mes", month);
  if (filters.topic) query.set("tema", filters.topic);
  if (filters.territory) query.set("territorio", filters.territory);
  if (filters.kind) query.set("evento", filters.kind);
  const search = query.toString();
  return search ? `/calendario?${search}` : "/calendario";
}

type Round = Awaited<ReturnType<typeof listCalendarRounds>>[number];

export function calendarClosingEvent(round: Round) {
  return {
    round,
    kind: "closing" as const,
    day: round.closesAt ? colombianDay(round.closesAt) : round.closesOn,
    time: round.closesAt,
  };
}

export function calendarEvents(rounds: readonly Round[], month: string, kind?: CalendarEventKind) {
  return rounds.flatMap((round) => [
    { round, kind: "opening" as const, day: round.opensOn, time: round.opensAt },
    calendarClosingEvent(round),
  ]).filter((event) => event.day?.slice(0, 7) === month && (!kind || event.kind === kind))
    .sort((a, b) => (a.day ?? "").localeCompare(b.day ?? "")
      || (a.time?.getTime() ?? Number.MAX_SAFE_INTEGER) - (b.time?.getTime() ?? Number.MAX_SAFE_INTEGER)
      || b.kind.localeCompare(a.kind)
      || calendarNameOrder.compare(a.round.programName, b.round.programName)
      || a.round.programSlug.localeCompare(b.round.programSlug)
      || a.round.edition.localeCompare(b.round.edition));
}

function queryCalendarMonth(month: string, now: Date, filters?: RoundScope) {
  return listCalendarRounds(connectDatabase(), now, `${month}-01`, `${shiftCalendarMonth(month, 1)}-01`, filters);
}

type CalendarEvent = ReturnType<typeof calendarEvents>[number];

export function groupCalendarDays(events: readonly CalendarEvent[]) {
  const days = new Map<string, CalendarEvent[]>();
  for (const event of events) {
    if (!event.day) continue;
    const group = days.get(event.day);
    if (group) group.push(event);
    else days.set(event.day, [event]);
  }
  return Array.from(days);
}

const loadNearbyCalendarMonth = unstable_cache(async (day: string, month: string) => {
  const rounds = await queryCalendarMonth(month, new Date(`${day}T00:00:00-05:00`));
  return rounds.map((round) => ({
    ...round,
    opensAt: round.opensAt?.toISOString() ?? null,
    closesAt: round.closesAt?.toISOString() ?? null,
    lastVerifiedAt: round.lastVerifiedAt?.toISOString() ?? null,
  }));
}, ["public-calendar-nearby-month"], { revalidate: 120 });

export async function loadCalendar(month: string, now: Date, filters?: CalendarFilters) {
  if (!process.env.DATABASE_URL?.trim()) return { kind: "ready", events: [] } as const;
  try {
    const day = colombianDay(now);
    const currentMonth = day.slice(0, 7);
    const cached = !filters?.topic && !filters?.territory && [
      shiftCalendarMonth(currentMonth, -1), currentMonth, shiftCalendarMonth(currentMonth, 1),
    ].includes(month);
    const rounds = cached
      ? (await loadNearbyCalendarMonth(day, month)).map((round) => ({
        ...round,
        opensAt: round.opensAt ? new Date(round.opensAt) : null,
        closesAt: round.closesAt ? new Date(round.closesAt) : null,
        lastVerifiedAt: round.lastVerifiedAt ? new Date(round.lastVerifiedAt) : null,
      }))
      : await queryCalendarMonth(month, now, filters);
    return { kind: "ready", events: calendarEvents(rounds, month, filters?.kind) } as const;
  } catch {
    return { kind: "unavailable" } as const;
  }
}
