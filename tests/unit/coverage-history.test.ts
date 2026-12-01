import { expect, it } from "vitest";
import { describeCoverageHistory } from "../../src/services/coverage-history";

it("describe initial coverage and verified additions and removals", () => {
  const history = describeCoverageHistory([
    {
      id: 1,
      verifiedAt: null,
      coverage: ["caldas", "choco"],
      sourceUrl: "https://example.org/terms",
    },
    {
      id: 2,
      verifiedAt: new Date("2026-11-28T15:00:00Z"),
      coverage: ["caldas", "tolima"],
      sourceUrl: "https://example.org/updated-terms",
    },
  ]);

  expect(history[0]).toMatchObject({
    initial: true,
    added: ["caldas", "choco"],
    removed: [],
  });
  expect(history[1]).toMatchObject({
    initial: false,
    sourceChanged: true,
    added: ["tolima"],
    removed: ["choco"],
  });
});
