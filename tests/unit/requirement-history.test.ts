import { expect, it } from "vitest";
import { describeRequirementHistory } from "../../src/services/requirement-history";

const firstRequirement = {
  id: "residence",
  question: "¿Resides en Bogotá?",
  explanation: "La convocatoria exige residencia en Bogotá.",
};

it("detects official requirement additions, removals, edits, and evidence changes", () => {
  const history = describeRequirementHistory([
    {
      id: 1,
      verifiedAt: null,
      requirements: [firstRequirement],
      sourceUrl: "https://example.org/first",
    },
    {
      id: 2,
      verifiedAt: new Date("2026-11-28T15:00:00Z"),
      requirements: [
        { ...firstRequirement, question: "¿Vives en Bogotá D. C.?" },
        { id: "age", question: "¿Tienes 18 años?", explanation: "Edad mínima a la fecha de cierre." },
      ],
      sourceUrl: "https://example.org/second",
    },
  ]);

  expect(history[0]).toMatchObject({ initial: true, added: [], removed: [], changed: [] });
  expect(history[1]).toMatchObject({
    initial: false,
    sourceChanged: true,
    added: [{ id: "age" }],
    removed: [],
    changed: [{ from: firstRequirement, to: { ...firstRequirement, question: "¿Vives en Bogotá D. C.?" } }],
  });
});
