import { expect, it } from "vitest";
import { calendarEvents, calendarHref, groupCalendarDays, readCalendarMonth, shiftCalendarMonth } from "../../src/services/opportunity-calendar";
import { calendarDownload } from "../../src/services/calendar-download";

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
    ["closing", "2026-05-31"], ["opening", "2026-05-31"], ["opening", "2026-05-31"],
  ]);
  expect(calendarEvents([{ ...base, closesAt: null, closesOn: "2026-06-11" }], "2026-06")[0])
    .toMatchObject({ kind: "closing", day: "2026-06-11", time: null });
});

it("ordena las horas confirmadas antes de las fechas sin hora y mantiene el día de Colombia", () => {
  const early = { ...base, edition: "cierre", opensOn: "2026-05-01", closesAt: new Date("2026-05-31T13:00:00Z") };
  const late = { ...base, edition: "apertura", opensAt: new Date("2026-06-01T01:00:00Z"), closesAt: null, closesOn: "2026-06-10" };
  const dateOnly = { ...base, edition: "fecha", closesAt: null, closesOn: "2026-06-11" };
  const groups = groupCalendarDays(calendarEvents([dateOnly, late, early], "2026-05"));
  expect(groups.map(([day, events]) => [day, events.map(({ round, kind }) => [round.edition, kind])])).toEqual([
    ["2026-05-01", [["cierre", "opening"]]],
    ["2026-05-31", [["cierre", "closing"], ["apertura", "opening"], ["fecha", "opening"]]],
  ]);
});

it("filtra el tipo de fecha incluso cuando la apertura y el cierre caen el mismo día", () => {
  const round = { ...base, closesAt: new Date("2026-06-01T04:30:00Z") };
  expect(calendarEvents([round], "2026-05", "opening").map(({ kind }) => kind)).toEqual(["opening"]);
  expect(calendarEvents([round], "2026-05", "closing").map(({ kind }) => kind)).toEqual(["closing"]);
  expect(calendarHref("2026-05", { topic: "vivienda", territory: "meta", kind: "closing" }))
    .toBe("/calendario?mes=2026-05&tema=vivienda&territorio=meta&evento=closing");
});

it("exporta la hora exacta en UTC y publica los cierres sin hora como fechas de día completo", () => {
  const now = new Date("2026-05-25T15:00:00Z");
  const precise = { ...base, closesAt: new Date("2026-06-01T04:30:00Z") };
  const dateOnly = { ...base, programName: "Educación, vivienda; formación ".repeat(5), closesAt: null, closesOn: "2026-06-11" };
  const [preciseClose] = calendarEvents([precise], "2026-05", "closing");
  const [dateOnlyClose] = calendarEvents([dateOnly], "2026-06", "closing");
  const exact = calendarDownload(preciseClose, now);
  const day = calendarDownload(dateOnlyClose, now);
  if (!exact || !day) throw new Error("Falta la descarga del calendario");
  const exactText = Buffer.from(exact.href.split(",")[1], "base64").toString("utf8");
  const dayText = Buffer.from(day.href.split(",")[1], "base64").toString("utf8");
  expect(exactText).toContain("DTSTART:20260601T043000Z\r\n");
  expect(day.filename).toBe("prueba-cierre-2026-06-11.ics");
  expect(dayText).toContain("DTSTART;VALUE=DATE:20260611\r\n");
  expect(dayText).toContain("La hora oficial está por confirmar.");
  expect(dayText.replaceAll("\r\n ", "")).toContain("Educación\\, vivienda\\; formación");
  expect(dayText.split("\r\n").every((line) => Buffer.byteLength(line) <= 75)).toBe(true);
  expect(dayText.match(/^UID:.+$/m)?.[0]).toBe(exactText.match(/^UID:.+$/m)?.[0]);
});
