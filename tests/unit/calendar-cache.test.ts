import { expect, it, vi } from "vitest";
import { listCalendarRounds } from "../../src/repositories/program-rounds";
import { loadCalendar } from "../../src/services/opportunity-calendar";

vi.mock("../../src/db", () => ({ connectDatabase: vi.fn() }));
vi.mock("../../src/repositories/program-rounds", () => ({ listCalendarRounds: vi.fn() }));
vi.mock("next/cache", () => ({
  unstable_cache: (query: (day: string, month: string) => Promise<unknown>) => {
    const entries = new Map<string, string>();
    return async (day: string, month: string) => {
      const key = `${day}/${month}`;
      if (!entries.has(key)) entries.set(key, JSON.stringify(await query(day, month)));
      return JSON.parse(entries.get(key)!);
    };
  },
}));

it("comparte la lectura mensual por día colombiano y conserva las horas al filtrar", async () => {
  vi.stubEnv("DATABASE_URL", "prueba");
  const closesAt = new Date("2026-12-21T04:59:00Z");
  vi.mocked(listCalendarRounds).mockResolvedValue([{
    programSlug: "prueba", edition: "1", programName: "Prueba", entityName: "Entidad",
    opensOn: "2026-12-03", opensAt: null, closesAt, closesOn: null,
    publishedOn: "2026-12-01", benefitType: null, lastVerifiedAt: null, sourceUrl: "https://example.org/",
  }]);
  const now = new Date("2026-12-04T04:59:59Z");

  try {
    expect(await loadCalendar("2026-12", now)).toMatchObject({ kind: "ready", events: [{ kind: "opening" }, { kind: "closing" }] });
    expect(await loadCalendar("2026-12", now, { kind: "closing" }))
      .toMatchObject({ kind: "ready", events: [{ kind: "closing", day: "2026-12-20", time: closesAt }] });
    expect(listCalendarRounds).toHaveBeenCalledTimes(1);

    await loadCalendar("2026-12", new Date("2026-12-04T05:00:00Z"));
    await loadCalendar("2026-12", now, { territory: "bogota" });
    for (const month of ["2026-11", "2027-01"]) {
      await loadCalendar(month, now);
      await loadCalendar(month, now, { kind: "closing" });
    }
    expect(listCalendarRounds).toHaveBeenCalledTimes(5);
    expect(listCalendarRounds).toHaveBeenLastCalledWith(undefined, new Date("2026-12-03T05:00:00Z"), "2027-01-01", "2027-02-01", undefined);
    await loadCalendar("2026-10", now);
    await loadCalendar("2026-10", now);
    expect(listCalendarRounds).toHaveBeenCalledTimes(7);
    expect(listCalendarRounds).toHaveBeenLastCalledWith(undefined, now, "2026-10-01", "2026-11-01", undefined);
  } finally {
    vi.unstubAllEnvs();
  }
});
