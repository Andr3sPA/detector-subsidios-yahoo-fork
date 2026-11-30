import { expect, it } from "vitest";
import { compatibilityPrograms, compatibilityHref, reviewCompatibility } from "../../src/services/compatibility";

it("vincula Mi Casa Segura con su cuestionario y ficha", () => {
  const program = compatibilityPrograms.find(({ id }) => id === "mi-casa-segura-2026-2");
  expect(program?.requirements).toHaveLength(2);
  expect(compatibilityHref("mi-casa-segura-meta", "2026-2")).toBe("/asistente/mi-casa-segura-2026-2");
});

it("mantiene los resultados incompletos y no elegibles separados para el cuestionario de vivienda", () => {
  const program = compatibilityPrograms.find(({ id }) => id === "mi-casa-segura-2026-2");
  if (!program) throw new Error("Falta el cuestionario de Mi Casa Segura");

  expect(reviewCompatibility(program.requirements, ["yes", ""])).toMatchObject({ outcome: "incomplete" });
  expect(reviewCompatibility(program.requirements, ["no", "yes"])).toMatchObject({ outcome: "unmet" });
  expect(reviewCompatibility(program.requirements, ["yes", "yes"])).toMatchObject({ outcome: "matches" });
});

it("explica cada requisito estructurado y distingue respuestas contradictorias", () => {
  const program = compatibilityPrograms.find(({ id }) => id === "talento-capital-10-1");
  if (!program) throw new Error("Falta el cuestionario de Talento Capital");

  const review = reviewCompatibility(program.requirements, ["yes", "contradictory", "no"]);
  expect(review.outcome).toBe("contradictory");
  expect(review.requirements).toEqual(expect.arrayContaining([
    expect.objectContaining({ id: "residencia-bogota", status: "met", explanation: expect.any(String) }),
    expect.objectContaining({ id: "bachillerato", status: "contradictory", explanation: expect.any(String) }),
    expect.objectContaining({ id: "edad", status: "unmet", explanation: expect.any(String) }),
  ]));
});
