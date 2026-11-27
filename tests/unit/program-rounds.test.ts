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
