export const topicLabels = { educacion: "Educación", emprendimiento: "Emprendimiento" };
export const departments = { antioquia: "Antioquia" } as const;

export const territorialCoverage = {
  medellin: { name: "Medellín", department: "antioquia" },
  "el-penol": { name: "El Peñol", department: "antioquia" },
} as const;

export type Territory = keyof typeof territorialCoverage;
export type Coverage = Territory | "nacional";

const municipalLabels = Object.fromEntries(
  Object.entries(territorialCoverage).map(([slug, item]) => [slug, item.name + ", " + departments[item.department]]),
) as Record<Territory, string>;
export const territoryLabels: Record<Coverage, string> = { nacional: "Cobertura nacional", ...municipalLabels };

type RoundFacts = {
  programSlug: string;
  edition: string;
  routeKey?: string;
  topic: keyof typeof topicLabels;
  territory: Coverage;
  summary: string;
  audience?: string;
  financing?: string;
  steps?: readonly string[];
};

export const roundFacts: readonly RoundFacts[] = [
  {
    programSlug: "fondo-emprender-sena", edition: "162 · Indígenas",
    routeKey: "162-indigenas", topic: "emprendimiento", territory: "nacional",
    summary: "Financiación para crear o fortalecer iniciativas productivas de población indígena en Colombia.",
    audience: "Población indígena en todo el país, con postulaciones individuales o asociativas sujetas a las bases.",
    financing: "Fondo Emprender publicó un presupuesto total de $8.000.000.000 COP para la convocatoria.",
  },
  {
    programSlug: "fondos-sapiencia-pregrados", edition: "2027-1",
    topic: "educacion", territory: "medellin",
    summary: "Créditos condonables para iniciar o continuar estudios de pregrado.",
    audience: "Personas nacidas en Medellín o con residencia continua en la ciudad durante los tres años anteriores.",
    financing: "El anuncio informó 832 cupos, con 136 financiados con recursos ordinarios y 696 por Presupuesto Participativo.",
  },
  {
    programSlug: "fondos-sapiencia-pregrados", edition: "2026-1",
    topic: "educacion", territory: "medellin",
    summary: "Créditos condonables para acceder y permanecer en la educación superior desde el primer semestre de 2026.",
    financing: "Sapiencia anunció 359 cupos para esta edición.",
  },
  {
    programSlug: "fondo-emprender-sena", edition: "309 · El Peñol, Antioquia",
    routeKey: "309-el-penol-antioquia",
    topic: "emprendimiento", territory: "el-penol",
    summary: "Financiación para crear o fortalecer iniciativas de la economía campesina y popular en El Peñol.",
    audience: "Iniciativas productivas de El Peñol, con postulaciones individuales o asociativas según los términos.",
    financing: "Las bases indican un presupuesto total de $711.750.000 COP para la convocatoria.",
    steps: [
      "Registrar la iniciativa en la Ruta Emprendedora de Fondo Emprender.",
      "Completar la orientación y estructurar el proyecto con el acompañamiento señalado por el SENA.",
      "Consultar en las bases oficiales las condiciones de acreditación y postulación de la modalidad correspondiente.",
    ],
  },
];

export function findRoundFacts(programSlug: string, edition: string) {
  return roundFacts.find((round) => round.programSlug === programSlug && round.edition === edition);
}

export function roundHref(programSlug: string, edition: string) {
  const routeKey = findRoundFacts(programSlug, edition)?.routeKey ?? edition;
  return `/beneficios/${encodeURIComponent(programSlug)}/${encodeURIComponent(routeKey)}`;
}
