import { expect, it } from "vitest";
import { compatibilityPrograms, compatibilityHref, reviewCompatibility } from "../../src/services/compatibility";

it("vincula Mi Casa Segura con su cuestionario y ficha", () => {
  const program = compatibilityPrograms.find(({ id }) => id === "mi-casa-segura-2026-2");
  expect(program?.questions).toHaveLength(2);
  expect(compatibilityHref("mi-casa-segura-meta", "2026-2")).toBe("/asistente/mi-casa-segura-2026-2");
});

it("mantiene los resultados incompletos y no elegibles separados para el cuestionario de vivienda", () => {
  const program = compatibilityPrograms.find(({ id }) => id === "mi-casa-segura-2026-2");
  if (!program) throw new Error("Falta el cuestionario de Mi Casa Segura");

  expect(reviewCompatibility(program.questions, ["yes", ""])).toMatchObject({ outcome: "incomplete" });
  expect(reviewCompatibility(program.questions, ["no", "yes"])).toMatchObject({ outcome: "unmet" });
  expect(reviewCompatibility(program.questions, ["yes", "yes"])).toMatchObject({ outcome: "matches" });
});
