import { expect, it } from "vitest";
import { describeFinancingHistory } from "../../src/services/financing-history";

it("preserves initial financing evidence and detects verified text changes", () => {
  const first = {
    id: 1,
    verifiedAt: null,
    financingText: "Presupuesto oficial de $711.750.000 COP.",
    sourceUrl: "https://example.org/convocatoria",
  };
  const second = {
    ...first,
    id: 2,
    verifiedAt: new Date("2026-11-28T15:00:00Z"),
    financingText: "Presupuesto oficial actualizado de $800.000.000 COP.",
  };

  expect(describeFinancingHistory([first])).toEqual([
    { version: first, initial: true, changed: false },
  ]);
  expect(describeFinancingHistory([first, second])).toEqual([
    { version: first, initial: true, changed: false },
    { version: second, initial: false, changed: true },
  ]);
});
