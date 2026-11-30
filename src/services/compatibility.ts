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
    requirements: [
      {
        id: "residencia-bogota",
        question: "¿Resides en Bogotá D. C.?",
        explanation: "El lineamiento limita la convocatoria a aspirantes residentes en Bogotá.",
      },
      {
        id: "bachillerato",
        question: "¿Tienes título de bachiller o validaste el bachillerato ante el ICFES?",
        explanation: "La ficha exige acreditar bachillerato o su validación ante el ICFES.",
      },
      {
        id: "edad",
        question: "¿Tienes 18 años cumplidos al cierre de la convocatoria?",
        explanation: "La edad mínima se mide a la fecha de cierre publicada.",
      },
    ],
  },
  {
    id: "volver-a-crecer-168",
    title: "Fondo Emprender 168 · Volver a Crecer",
    programSlug: "fondo-emprender-sena",
    edition: "168 · Volver a Crecer",
    requirements: [
      {
        id: "territorio-negocio",
        question: "¿Está tu negocio en Caldas, Chocó, Quindío, Risaralda, Tolima o Valle del Cauca?",
        explanation: "Los términos limitan la convocatoria a estos seis departamentos.",
      },
      {
        id: "formalizacion",
        question: "¿Está formalmente constituido tu negocio?",
        explanation: "La convocatoria exige acreditar formalización del negocio.",
      },
      {
        id: "afectacion",
        question: "¿Puedes acreditar que tu negocio se vio afectado por el terremoto del 10 de agosto de 2026 o por incendios forestales?",
        explanation: "Debes aportar evidencia verificable de una afectación admitida.",
      },
    ],
  },
  {
    id: "mi-casa-segura-2026-2",
    title: "Mi Casa Segura 2026-2 · Meta",
    programSlug: "mi-casa-segura-meta",
    edition: "2026-2",
    requirements: [
      {
        id: "condiciones-sfv",
        question: "¿Tu hogar cumple las condiciones del subsidio familiar de vivienda del Meta?",
        explanation: "La resolución requiere que el hogar sea elegible para el subsidio familiar de vivienda.",
      },
      {
        id: "proyecto-vis",
        question: "¿Te postularías a una vivienda nueva de interés social en un proyecto habilitado en Villavicencio?",
        explanation: "La postulación corresponde a una vivienda VIS nueva habilitada en Villavicencio.",
      },
    ],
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
