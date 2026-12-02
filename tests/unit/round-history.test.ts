import { expect, it } from "vitest";
import { describeRoundHistory, describeRoundStatusTransitions, type RoundVersion } from "../../src/services/round-history";
import { getRoundStatus } from "../../src/repositories/program-rounds";

const first: RoundVersion = {
  id: 1,
  verifiedAt: new Date("2026-11-20T15:00:00Z"),
  opensOn: "2026-11-20",
  opensAt: new Date("2026-11-20T20:00:00Z"),
  closesAt: new Date("2026-12-01T22:00:00Z"),
  closesOn: null,
  publishedOn: "2026-11-15",
  benefitType: "financing",
  sourceUrl: "https://example.org/evidence-first",
};

it("describes only verified catalog fields changed between consecutive versions", () => {
  const second: RoundVersion = {
    ...first,
    id: 2,
    verifiedAt: new Date("2026-11-25T15:00:00Z"),
    opensOn: "2026-11-21",
    closesAt: new Date("2026-12-08T22:00:00Z"),
    benefitType: "forgivable_credit",
    sourceUrl: "https://example.org/evidence-second",
  };
  const history = describeRoundHistory([first, second]);

  expect(history[0]).toMatchObject({ initial: true, changes: [] });
  expect(history[1]).toMatchObject({
    initial: false,
    changes: [
      { field: "Apertura", to: expect.stringContaining("21 de noviembre de 2026") },
      { field: "Cierre", to: expect.stringContaining("8 de diciembre de 2026") },
      { field: "Tipo de beneficio", from: "Financiación", to: "Crédito condonable" },
    ],
  });
  expect(history[1].version.sourceUrl).toBe("https://example.org/evidence-second");
});

it("does not report changes when the versioned facts are identical", () => {
  const next = { ...first, id: 2, verifiedAt: new Date("2026-11-25T15:00:00Z") };

  expect(describeRoundHistory([first, next])[1]).toMatchObject({ initial: false, changes: [] });
});

it("derives status transitions only between consecutive versions with verification times", () => {
  const baseline = { ...first, id: 1, verifiedAt: null };
  const verified = {
    ...first,
    id: 2,
    verifiedAt: new Date("2026-11-18T15:00:00Z"),
    opensOn: "2026-11-17",
    opensAt: null,
    closesAt: new Date("2026-11-20T17:00:00Z"),
  };
  const closed = {
    ...verified,
    id: 3,
    verifiedAt: new Date("2026-11-20T18:00:00Z"),
    benefitType: null,
  };

  expect(describeRoundStatusTransitions([baseline, verified, closed], getRoundStatus)).toEqual([
    {
      previousVersion: verified,
      previousStatus: "open",
      version: closed,
      status: "closed",
    },
  ]);
});

it("does not report status transitions when consecutive snapshots derive the same state", () => {
  const next = {
    ...first,
    id: 2,
    verifiedAt: new Date("2026-11-20T18:00:00Z"),
  };

  expect(describeRoundStatusTransitions([first, next], getRoundStatus)).toEqual([]);
});
