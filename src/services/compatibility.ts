import { findRoundFacts } from "./round-facts";

export type CompatibilityAnswer = "yes" | "no" | "contradictory" | "";

export type CompatibilityRequirement = {
  id: string;
  question: string;
  explanation: string;
};

export type CompatibilityRequirementResult = CompatibilityRequirement & {
  answer: CompatibilityAnswer;
  status: "met" | "unmet" | "omitted" | "contradictory";
};

export type CompatibilityOutcome = "matches" | "unmet" | "incomplete" | "contradictory";

export const compatibilityPrograms = [
  {
    id: "talento-capital-10-1",
    title: "Talento Capital Formación 10.1",
    programSlug: "talento-capital-formacion",
    edition: "10.1",
    requirements: findRoundFacts("talento-capital-formacion", "10.1")?.requirements ?? [],
  },
  {
    id: "volver-a-crecer-168",
    title: "Fondo Emprender 168 · Volver a Crecer",
    programSlug: "fondo-emprender-sena",
    edition: "168 · Volver a Crecer",
    requirements: findRoundFacts("fondo-emprender-sena", "168 · Volver a Crecer")?.requirements ?? [],
  },
  {
    id: "mi-casa-segura-2026-2",
    title: "Mi Casa Segura 2026-2 · Meta",
    programSlug: "mi-casa-segura-meta",
    edition: "2026-2",
    requirements: findRoundFacts("mi-casa-segura-meta", "2026-2")?.requirements ?? [],
  },
] as const;

export function compatibilityHref(programSlug: string, edition: string) {
  const program = compatibilityPrograms.find((item) => item.programSlug === programSlug && item.edition === edition);
  return program ? `/asistente/${program.id}` : null;
}

export function reviewCompatibility(
  requirements: readonly CompatibilityRequirement[],
  answers: readonly CompatibilityAnswer[],
) {
  const results: CompatibilityRequirementResult[] = requirements.map((requirement, index) => {
    const answer = answers[index] ?? "";
    const status = answer === "contradictory"
      ? "contradictory"
      : answer === "yes"
        ? "met"
        : answer === "no"
          ? "unmet"
          : "omitted";
    return { ...requirement, answer, status };
  });

  const outcome: CompatibilityOutcome = results.some(({ status }) => status === "contradictory")
    ? "contradictory"
    : results.some(({ status }) => status === "unmet")
      ? "unmet"
      : results.some(({ status }) => status === "omitted")
        ? "incomplete"
        : "matches";

  return { outcome, requirements: results } as const;
}
