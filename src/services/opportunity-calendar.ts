import { connectDatabase } from "../db";
import { listCalendarRounds } from "../repositories/program-rounds";
import { colombianDay } from "./round-display";

const monthName = new Intl.DateTimeFormat("es-CO", {
  month: "long", year: "numeric", timeZone: "UTC",
});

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

type Round = Awaited<ReturnType<typeof listCalendarRounds>>[number];

export function calendarEvents(rounds: readonly Round[], month: string) {
  return rounds.flatMap((round) => [
    { round, kind: "opening" as const, day: round.opensOn, time: round.opensAt },
    { round, kind: "closing" as const, day: round.closesAt ? colombianDay(round.closesAt) : round.closesOn, time: round.closesAt },
  ]).filter((event) => event.day?.slice(0, 7) === month)
    .sort((a, b) => (a.day ?? "").localeCompare(b.day ?? "") || b.kind.localeCompare(a.kind) ||
      a.round.programName.localeCompare(b.round.programName, "es-CO"));
}

export async function loadCalendar(month: string, now: Date) {
  if (!process.env.DATABASE_URL?.trim()) return { kind: "ready", events: [] } as const;
  try {
    const rounds = await listCalendarRounds(
      connectDatabase(), now, `${month}-01`, `${shiftCalendarMonth(month, 1)}-01`,
    );
    return { kind: "ready", events: calendarEvents(rounds, month) } as const;
  } catch {
    return { kind: "unavailable" } as const;
  }
}
