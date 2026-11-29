export const compatibilityPrograms = [
  {
    id: "talento-capital-10-1",
    title: "Talento Capital Formación 10.1",
    programSlug: "talento-capital-formacion",
    edition: "10.1",
    questions: [
      "¿Resides en Bogotá D. C.?",
      "¿Tienes título de bachiller o validaste el bachillerato ante el ICFES?",
      "¿Tienes 18 años cumplidos al cierre de la convocatoria?",
    ],
  },
  {
    id: "volver-a-crecer-168",
    title: "Fondo Emprender 168 · Volver a Crecer",
    programSlug: "fondo-emprender-sena",
    edition: "168 · Volver a Crecer",
    questions: [
      "¿Está tu negocio en Caldas, Chocó, Quindío, Risaralda, Tolima o Valle del Cauca?",
      "¿Está formalmente constituido tu negocio?",
      "¿Puedes acreditar que tu negocio se vio afectado por el terremoto del 10 de agosto de 2026 o por incendios forestales?",
    ],
  },
  {
    id: "mi-casa-segura-2026-2",
    title: "Mi Casa Segura 2026-2 · Meta",
    programSlug: "mi-casa-segura-meta",
    edition: "2026-2",
    questions: [
      "¿Tu hogar cumple las condiciones del subsidio familiar de vivienda del Meta?",
      "¿Te postularías a una vivienda nueva de interés social en un proyecto habilitado en Villavicencio?",
    ],
  },
] as const;

export function compatibilityHref(programSlug: string, edition: string) {
  const program = compatibilityPrograms.find((item) => item.programSlug === programSlug && item.edition === edition);
  return program ? `/asistente/${program.id}` : null;
}

export type CompatibilityAnswer = "yes" | "no" | "";

export function reviewCompatibility(questions: readonly string[], answers: readonly CompatibilityAnswer[]) {
  const requirements = questions.map((question, index) => ({ question, answer: answers[index] ?? "" }));
  const outcome = requirements.some(({ answer }) => answer === "no") ? "unmet"
    : requirements.some(({ answer }) => answer === "") ? "incomplete" : "matches";
  return { outcome, requirements } as const;
}
