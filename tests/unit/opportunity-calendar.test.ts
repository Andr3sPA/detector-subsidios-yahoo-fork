import { expect, it } from "vitest";
import { calendarEvents, readCalendarMonth, shiftCalendarMonth } from "../../src/services/opportunity-calendar";

const base = {
  programSlug: "prueba", programName: "Prueba", edition: "1", entityName: "Entidad",
  publishedOn: "2026-05-01", opensOn: "2026-05-31", opensAt: null, sourceUrl: "https://example.org/",
  closesOn: null, lastVerifiedAt: null, benefitType: null,
};

it("incluye la hora de apertura confirmada en el mes local", () => {
  const opensAt = new Date("2026-06-01T01:00:00Z");
  expect(calendarEvents([{ ...base, opensAt, closesAt: new Date("2026-06-11T23:00:00Z") }], "2026-05")[0])
    .toMatchObject({ kind: "opening", day: "2026-05-31", time: opensAt });
});

it("elige el mes actual en Bogotá y valida meses", () => {
  const now = new Date("2026-12-01T04:30:00Z");
  expect(readCalendarMonth(undefined, now)).toBe("2026-11");
  expect(readCalendarMonth("2026-13", now)).toBe("2026-11");
  expect(readCalendarMonth("2026-06", now)).toBe("2026-06");
  expect(shiftCalendarMonth("2026-12", 1)).toBe("2027-01");
});

it("ordena las fechas y conserva la precisión de cierres", () => {
  const events = calendarEvents([
    { ...base, closesAt: new Date("2026-06-01T04:30:00Z") },
    { ...base, edition: "2", closesAt: null, closesOn: "2026-06-11" },
  ], "2026-05");
  expect(events.map(({ kind, day }) => [kind, day])).toEqual([
    ["opening", "2026-05-31"], ["opening", "2026-05-31"], ["closing", "2026-05-31"],
  ]);
  expect(calendarEvents([{ ...base, closesAt: null, closesOn: "2026-06-11" }], "2026-06")[0])
    .toMatchObject({ kind: "closing", day: "2026-06-11", time: null });
});
