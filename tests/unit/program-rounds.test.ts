import { expect, it } from "vitest";
import { getRoundStatus } from "../../src/repositories/program-rounds";

const round = { opensOn: "2026-10-29", closesAt: new Date("2026-11-19T17:00:00Z") };

it("respeta el cambio de día en Bogotá y mantiene la hora de apertura sin confirmar", () => {
  expect(getRoundStatus(round, new Date("2026-10-29T04:59:59Z"))).toBe("scheduled");
  expect(getRoundStatus(round, new Date("2026-10-29T05:00:00Z"))).toBe("opening_day");
  expect(getRoundStatus(round, new Date("2026-10-30T05:00:00Z"))).toBe("open");
});

it("marca la convocatoria como cerrada desde el instante oficial de cierre", () => {
  expect(getRoundStatus(round, new Date("2026-11-19T16:59:59Z"))).toBe("open");
  expect(getRoundStatus(round, new Date("2026-11-19T17:00:00Z"))).toBe("closed");
});

it("no inventa una hora para cierres publicados solo con fecha", () => {
  const daily = { opensOn: "2026-05-14", closesOn: "2026-06-11", closesAt: null };
  expect(getRoundStatus(daily, new Date("2026-06-11T04:59:59Z"))).toBe("open");
  expect(getRoundStatus(daily, new Date("2026-06-11T05:00:00Z"))).toBe("closing_day");
  expect(getRoundStatus(daily, new Date("2026-06-12T05:00:00Z"))).toBe("closed");
});
