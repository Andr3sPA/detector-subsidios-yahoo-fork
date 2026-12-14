import { prosperidadTelasSnapshot } from "./sources/prosperidad-telas";
import { icetexChinaEdition, icetexChinaFinancing, icetexChinaRounds } from "./sources/icetex-china";
import { icetexInternationalAwardRounds } from "./sources/icetex-international-awards";
import { antCampoMilagroSucre } from "./sources/ant-campo-milagro";

export const topicLabels = { educacion: "Educación", emprendimiento: "Emprendimiento", vivienda: "Vivienda" };
export const departments = {
  antioquia: "Antioquia", bogota: "Bogotá D. C.", caldas: "Caldas", choco: "Chocó", huila: "Huila",
  meta: "Meta", quindio: "Quindío", risaralda: "Risaralda", sucre: "Sucre", tolima: "Tolima", "valle-del-cauca": "Valle del Cauca",
} as const;

export const territorialCoverage = {
  medellin: { name: "Medellín", department: "antioquia" },
  "el-penol": { name: "El Peñol", department: "antioquia" },
  "san-agustin": { name: "San Agustín", department: "huila" },
  villavicencio: { name: "Villavicencio", department: "meta" },
} as const;

export type Territory = keyof typeof territorialCoverage;
export type Coverage = Territory | keyof typeof departments | "nacional";

const municipalLabels = Object.fromEntries(
  Object.entries(territorialCoverage).map(([slug, item]) => [slug, item.name + ", " + departments[item.department]]),
) as Record<Territory, string>;
export const territoryLabels: Record<Coverage, string> = { nacional: "Cobertura nacional", ...departments, ...municipalLabels };

type RoundFacts = {
  programSlug: string;
  edition: string;
  routeKey?: string;
  routeAliases?: readonly string[];
  topic: keyof typeof topicLabels;
  territories: readonly Coverage[];
  summary: string;
  audience?: string;
  requirements?: readonly OfficialRequirement[];
  financing?: string;
  applicationUrl?: string;
  steps?: readonly string[];
  statusLabel?: string;
  statusDisclaimer?: string;
  officialStatusObservations?: readonly OfficialStatusObservation[];
};

export type OfficialStatusObservation = {
  status: "open" | "closed" | "unavailable";
  observedOn: string;
  note: string;
  sourceUrl: string;
};

export const officialStatusObservationLabels: Record<OfficialStatusObservation["status"], string> = {
  open: "Inscripción abierta",
  closed: "Inscripción cerrada",
  unavailable: "No disponible",
};

export function latestOfficialStatusObservation(
  observations: readonly OfficialStatusObservation[] | undefined,
) {
  return observations?.reduce<OfficialStatusObservation | undefined>(
    (latest, observation) => !latest || observation.observedOn > latest.observedOn ? observation : latest,
    undefined,
  );
}

export type OfficialRequirement = {
  id: string;
  question: string;
  explanation: string;
};

export const roundFacts: readonly RoundFacts[] = [
  {
    programSlug: antCampoMilagroSucre.programId,
    edition: antCampoMilagroSucre.edition,
    topic: "emprendimiento",
    territories: ["sucre"],
    summary: "Cofinanciación de cultivos de ciclo corto y actividades pecuarias en Sucre.",
    audience: "Organizaciones campesinas de Sucre afectadas por El Niño que participan en programas de acceso a tierras, reconocimiento de derechos o territorialidades campesinas de la ANT.",
    financing: antCampoMilagroSucre.financingText,
    applicationUrl: antCampoMilagroSucre.applicationUrl,
    steps: [
      "Descarga los formatos y reúne los documentos de la organización y del predio según los términos de la ANT.",
      "Radica la iniciativa en el formulario oficial o en la Unidad de Gestión Territorial de la ANT en Sincelejo.",
    ],
  },
  ...icetexInternationalAwardRounds.map((round): RoundFacts => ({
    programSlug: round.programId, edition: round.edition, topic: "educacion", territories: ["nacional"],
    summary: round.summary, audience: round.audience, financing: round.financingText,
    applicationUrl: round.sourceUrl,
    steps: [round.admissionStep, "Completa la postulación y adjunta los documentos exigidos en el portal de ICETEX."],
  })),
  ...icetexChinaRounds.map(({ programId, audience, sourceUrl }): RoundFacts => ({
    programSlug: programId, edition: icetexChinaEdition, topic: "educacion", territories: ["nacional"],
    summary: "Beca del Gobierno chino para estudios presenciales, con matrícula completa y estipendio.",
    audience,
    financing: icetexChinaFinancing,
    applicationUrl: sourceUrl,
    steps: ["Consulta los requisitos y documentos de tu nivel en la ficha oficial.", "Completa la inscripción tanto en el portal del Consejo de Becas de China como en el de ICETEX."],
  })),
  {
    programSlug: "mi-casa-segura-meta", edition: "2026-2", topic: "vivienda", territories: ["villavicencio"],
    summary: "Subsidio complementario para comprar vivienda nueva de interés social en proyectos seleccionados en Villavicencio.",
    audience: "Hogares que cumplan las condiciones del subsidio familiar de vivienda del Meta y se postulen a un proyecto habilitado en Villavicencio.",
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
    applicationUrl: "https://vivienda.meta.gov.co/",
    steps: [
      "Consulta los requisitos, documentos y proyectos habilitados en vivienda.meta.gov.co.",
      "Realiza la caracterización y postulación en el portal oficial de vivienda de la Gobernación del Meta.",
      "Para el corte final, el cronograma prevé preselección el 24 de diciembre de 2026 y selección el 18 de enero de 2027.",
    ],
  },
  {
    programSlug: "talento-capital-formacion", edition: "10.1",
    topic: "educacion", territories: ["bogota"],
    summary: "Cursos virtuales de 90 horas sobre marketing digital y finanzas o atención al cliente, con énfasis en inteligencia artificial.",
    audience: "Personas bachilleres que residan en Bogotá D. C. y tengan 18 años cumplidos al cierre. El lineamiento oficial detalla cómo acreditar la residencia y las restricciones relacionadas con ediciones anteriores.",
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
    financing: "Atenea ofrece 500 cupos sin costo. La certificación de industria es gratuita para quienes cumplan al menos 63 de las 90 horas.",
    steps: [
      "Revisar el lineamiento para aspirantes en la página oficial de Atenea.",
      "Ingresar a SICORE, completar la hoja de vida y elegir un solo curso en la edición 10.1.",
      "Consultar en SICORE los resultados previstos para el 18 de enero de 2027.",
    ],
  },
  {
    programSlug: "fondo-emprender-sena", edition: "168 · Volver a Crecer",
    routeKey: "168-2026", routeAliases: ["168-volver-a-crecer"], topic: "emprendimiento",
    territories: ["caldas", "choco", "quindio", "risaralda", "tolima", "valle-del-cauca"],
    summary: "Capital semilla para fortalecer negocios afectados por el terremoto del 10 de agosto de 2026 o por incendios forestales.",
    audience: "Negocios formalmente constituidos en los departamentos indicados, con afectación acreditada según las bases. Admite postulaciones individuales y asociativas.",
    statusLabel: "Abierta según fechas publicadas; verificar fuente",
    statusDisclaimer: "La clasificación se deriva del cronograma publicado y no confirma que el formulario siga operando ni descarta un cierre anticipado.",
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
    financing: "Presupuesto total de $34.140.799.482 COP. Los montos por proyecto y las condiciones de condonación se detallan en los términos oficiales.",
    steps: [
      "Revisar la documentación exigida para acreditar la afectación y la formalización del negocio.",
      "Registrarse y completar la Ruta Emprendedora gratuita del SENA con el plan de inversión.",
      "Presentar el plan en la plataforma oficial antes del cierre.",
    ],
  },
  {
    programSlug: "fondo-emprender-sena", edition: "329 · San Agustín, Huila",
    routeKey: "329-san-agustin-huila", topic: "emprendimiento", territories: ["san-agustin"],
    summary: "Capital semilla condonable para crear o fortalecer iniciativas de la economía campesina y popular en San Agustín.",
    audience: "Personas domiciliadas en San Agustín, con iniciativas individuales o asociativas. Las bases exigen un certificado de domicilio expedido como máximo 30 días antes de postularse.",
    financing: "Presupuesto total de $711.750.000 COP. Las bases asignan al menos el 70 % a iniciativas asociativas.",
    steps: [
      "Completar la Ruta Emprendedora del SENA antes de postularse.",
      "Presentar el plan por la plataforma de Fondo Emprender durante el periodo de inscripción.",
      "Consultar en la página oficial los informes de evaluación. El cronograma prevé el informe final para el 2 de diciembre de 2026.",
    ],
  },
  {
    programSlug: "fondo-emprender-sena", edition: "162 · Indígenas",
    routeKey: "162-indigenas", topic: "emprendimiento", territories: ["nacional"],
    summary: "Financiación para crear o fortalecer iniciativas productivas de población indígena en Colombia.",
    audience: "Población indígena en todo el país, con postulaciones individuales o asociativas sujetas a las bases.",
    financing: "Fondo Emprender publicó un presupuesto total de $8.000.000.000 COP para la convocatoria.",
  },
  {
    programSlug: prosperidadTelasSnapshot.programSlug,
    edition: prosperidadTelasSnapshot.edition,
    routeKey: prosperidadTelasSnapshot.stableId,
    topic: "emprendimiento",
    territories: ["nacional"],
    summary: "Entrega gratuita de telas como insumo y formación asociativa para fortalecer unidades productivas y organizaciones de economía popular.",
    audience: "Unidades productivas, organizaciones y asociaciones comunitarias de economía popular dedicadas a confección, costura o transformación textil; conformadas por población vulnerable y con mínimo tres meses de funcionamiento comprobable.",
    requirements: [
      {
        id: "poblacion-vulnerable",
        question: "¿La organización está conformada por personas en condición de vulnerabilidad según los criterios publicados?",
        explanation: "La publicación menciona Sisbén IV A1-C18, víctimas del conflicto, madres cabeza de hogar, jóvenes y personas con discapacidad.",
      },
      {
        id: "funcionamiento",
        question: "¿Puede comprobar al menos tres meses de funcionamiento?",
        explanation: "La publicación exige un mínimo de tres meses de funcionamiento comprobable.",
      },
      {
        id: "constitucion-legal",
        question: "¿La organización está legalmente constituida?",
        explanation: "La convocatoria incluye la constitución legal entre sus requisitos habilitantes.",
      },
      {
        id: "actividad-textil",
        question: "¿Desarrolla actividades de confección, costura, diseño o transformación textil y cuenta con capacidad básica instalada?",
        explanation: "La publicación pide actividad textil y capacidad instalada básica, como máquinas, lugar de trabajo y talento humano.",
      },
      {
        id: "territorio-nacional",
        question: "¿Está ubicada en Colombia?",
        explanation: "La convocatoria admite organizaciones ubicadas en el territorio nacional.",
      },
      {
        id: "formulario-soportes",
        question: "¿Completó el formulario y adjuntó los soportes requeridos?",
        explanation: "La inscripción exige completar el formulario oficial y adjuntar los documentos de soporte solicitados.",
      },
    ],
    financing: "Entrega en especie de rollos de tela y formación asociativa. La nota de apertura informó un valor global superior a $100.000 millones para las existencias, sin monto asignado por organización.",
    officialStatusObservations: [{
      status: "closed",
      observedOn: "2025-07-04",
      note: "El informe oficial confirma que la inscripción cerró después de recibir postulaciones del 6 al 20 de junio de 2025; la evaluación de solicitudes continuaba.",
      sourceUrl: "https://prosperidadsocial.gov.co/postulaciones-a-la-convocatoria-de-entrega-de-telas/",
    }],
  },
  {
    programSlug: "fondos-sapiencia-pregrados", edition: "2027-1",
    topic: "educacion", territories: ["medellin"],
    summary: "Créditos condonables para iniciar o continuar estudios de pregrado.",
    audience: "Personas nacidas en Medellín o con residencia continua en la ciudad durante los tres años anteriores.",
    financing: "El anuncio informó 832 cupos, con 136 financiados con recursos ordinarios y 696 por Presupuesto Participativo.",
  },
  {
    programSlug: "fondos-sapiencia-pregrados", edition: "2026-1",
    topic: "educacion", territories: ["medellin"],
    summary: "Créditos condonables para acceder y permanecer en la educación superior desde el primer semestre de 2026.",
    financing: "Sapiencia anunció 359 cupos para esta edición.",
  },
  {
    programSlug: "fondo-emprender-sena", edition: "309 · El Peñol, Antioquia",
    routeKey: "309-el-penol-antioquia",
    topic: "emprendimiento", territories: ["el-penol"],
    summary: "Financiación para crear o fortalecer iniciativas de la economía campesina y popular en El Peñol.",
    audience: "Iniciativas productivas de El Peñol, con postulaciones individuales o asociativas según los términos.",
    financing: "Las bases indican un presupuesto total de $711.750.000 COP para la convocatoria.",
    steps: [
      "Registrar la iniciativa en la Ruta Emprendedora de Fondo Emprender.",
      "Completar la orientación y estructurar el proyecto con el acompañamiento señalado por el SENA.",
      "Consultar en las bases oficiales las condiciones de acreditación y postulación de la modalidad correspondiente.",
    ],
  },
  ...[
    {
      programSlug: "icetex-pregrado-talento-stem",
      edition: "2027-1",
      summary: "Crédito educativo de pregrado 2027-1 del Plan Flexible 30%.",
      audience: "Programas de pregrado en ingeniería, arquitectura, urbanismo, matemáticas o ciencias naturales.",
    },
    {
      programSlug: "icetex-pregrado-ciencias-salud",
      edition: "2027-1",
      summary: "Crédito educativo de pregrado 2027-1 del Plan Flexible 30%.",
      audience: "Programas de pregrado asociados con ciencias de la salud; medicina está excluida.",
    },
    {
      programSlug: "icetex-pregrado-impulso-desarrollo",
      edition: "2027-1",
      summary: "Crédito educativo de pregrado 2027-1 del Plan Flexible 30%.",
      audience: "Programas de pregrado en agronomía, veterinaria, economía, administración o contaduría.",
    },
    {
      programSlug: "icetex-pregrado-ciencias-sociales-educacion",
      edition: "2027-1",
      summary: "Crédito educativo de pregrado 2027-1 del Plan Flexible 30%.",
      audience: "Programas de pregrado en Bellas Artes, Ciencias de la Educación, Ciencias Sociales o Humanas.",
    },
    {
      programSlug: "icetex-pregrado-ies-publicas",
      edition: "2027-1",
      summary: "Crédito educativo de pregrado 2027-1 del Plan Flexible 30%.",
      audience: "Sostenimiento para estudiantes de instituciones públicas; la fuente publica un límite de 5 SMLMV.",
    },
  ].map((round) => ({
    ...round,
    topic: "educacion" as const,
    territories: ["nacional"] as const,
    officialStatusObservations: [
      {
        status: "open" as const,
        observedOn: "2026-12-06",
        note: "La página del Plan Flexible mostraba la convocatoria abierta en la consulta del 6 de diciembre; los formularios podían cerrar antes por disponibilidad de recursos.",
        sourceUrl: "https://web.icetex.gov.co/es/-/tu-pagas-el-30",
      },
      {
        status: "open" as const,
        observedOn: "2026-12-07",
        note: "La página del Plan Flexible informa convocatoria abierta para estas líneas y advierte que los formularios pueden cerrar antes por disponibilidad de recursos.",
        sourceUrl: "https://web.icetex.gov.co/es/-/tu-pagas-el-30",
      },
    ] satisfies readonly OfficialStatusObservation[],
  })),
  {
    programSlug: "icetex-pregrado-formacion-medicina",
    edition: "2027-1",
    topic: "educacion",
    territories: ["nacional"],
    summary: "Crédito educativo de pregrado 2027-1 para Formación en Medicina, modalidad de sostenimiento.",
    audience: "Programas de pregrado en Medicina en Colombia, modalidad de sostenimiento.",
    officialStatusObservations: [
      {
        status: "unavailable",
        observedOn: "2026-12-06",
        note: "La página del Plan Progresivo informaba que la convocatoria 2027-1 de Formación en Medicina no estaba disponible en la revisión del 6 de diciembre.",
        sourceUrl: "https://web.icetex.gov.co/es/-/plan-progresivo-mediano-plazo-linea-tu-eliges-el-40",
      },
      {
        status: "unavailable",
        observedOn: "2026-12-07",
        note: "La página del Plan Progresivo informa que la convocatoria 2027-1 de Formación en Medicina no se encuentra disponible.",
        sourceUrl: "https://web.icetex.gov.co/es/-/plan-progresivo-mediano-plazo-linea-tu-eliges-el-40",
      },
    ],
  },
];

export function matchesCoverage(territories: readonly Coverage[], filter: Coverage) {
  return territories.some((slug) => slug === filter
    || (Object.hasOwn(territorialCoverage, slug) && territorialCoverage[slug as Territory].department === filter));
}

export function coverageLabel(territories: readonly Coverage[]) {
  return territories.map((slug) => territoryLabels[slug]).join(", ");
}

export function findRoundFacts(programSlug: string, edition: string) {
  return roundFacts.find((round) => round.programSlug === programSlug && round.edition === edition);
}

function normalizeSearchText(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es-CO");
}

export function findRoundsByAudience(query: string) {
  const terms = new Set(query.trim().split(/\s+/).filter(Boolean).map(normalizeSearchText));
  if (terms.size === 0) return [];
  return roundFacts.filter((round) => {
    const audience = round.audience;
    return audience !== undefined
      && Array.from(terms).every((term) => normalizeSearchText(audience).includes(term));
  });
}

export function roundHref(programSlug: string, edition: string) {
  const routeKey = findRoundFacts(programSlug, edition)?.routeKey ?? edition;
  return `/beneficios/${encodeURIComponent(programSlug)}/${encodeURIComponent(routeKey)}`;
}
