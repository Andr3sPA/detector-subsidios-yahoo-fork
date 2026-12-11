export type OfficialPageReviewCandidate = {
  candidateId: string;
  canonicalProgramId: string;
  editionId: string | null;
  title: string;
  entity: string;
  category: "education" | "housing" | "household-support";
  candidateClass: "subsidy" | "direct_benefit" | "generic_service" | "news" | "award" | "unclear";
  programMode: "evergreen_entitlement" | "time_limited_call" | "payment_cycle" | "informational" | "unknown";
  applicationStatus: "confirmed_open" | "confirmed_closed" | "unknown";
  benefitType: "transfer" | "subsidy" | "credit" | "forgivable_credit" | "scholarship" | "free_training" | "grant" | "other";
  sourceDate: string | null;
  observedOn: string;
  eligibilitySummary: string | null;
  evidence: readonly string[];
  sourceUrl: string;
};

export const officialPageReviewCandidates: readonly OfficialPageReviewCandidate[] = [
  {
    candidateId: "prosperidad-social-renta-ciudadana-evergreen",
    canonicalProgramId: "prosperidad-social:renta-ciudadana",
    editionId: null,
    title: "Renta Ciudadana",
    entity: "Prosperidad Social",
    category: "household-support",
    candidateClass: "direct_benefit",
    programMode: "evergreen_entitlement",
    applicationStatus: "unknown",
    benefitType: "transfer",
    sourceDate: null,
    observedOn: "2026-12-10",
    eligibilitySummary: "Hogares en pobreza extrema, pobreza o vulnerabilidad socioeconómica, con prioridad para hogares con personas con discapacidad o niñas, niños y adolescentes.",
    evidence: [
      "Renta Ciudadana es un programa que busca contribuir a la superación de la pobreza, fomentar la movilidad social y fortalecer la economía local, mediante la entrega de ayudas económicas, conocidas como Transferencias Monetarias Condicionadas y No Condicionadas.",
      "Actualmente, están en ejecución las líneas de intervención Valoración del Cuidado y Colombia sin Hambre.",
      "Renta Ciudadana está dirigido a hogares en situación de pobreza extrema, pobreza y vulnerabilidad socioeconómica.",
      "quinta entrega de transferencias de la Línea de Intervención Valoración del Cuidado.",
    ],
    sourceUrl: "https://prosperidadsocial.gov.co/sgpp/transferencias/renta-ciudadana/",
  },
  {
    candidateId: "prosperidad-social-renta-joven-evergreen",
    canonicalProgramId: "prosperidad-social:renta-joven",
    editionId: null,
    title: "Renta Joven",
    entity: "Prosperidad Social",
    category: "education",
    candidateClass: "direct_benefit",
    programMode: "evergreen_entitlement",
    applicationStatus: "unknown",
    benefitType: "transfer",
    sourceDate: null,
    observedOn: "2026-12-10",
    eligibilitySummary: "La página indica edad de 14 a 28 años, título de bachiller, focalización socioeconómica o censal y matrícula en educación superior o formación complementaria; requiere revisar las demás condiciones oficiales.",
    evidence: [
      "Este programa fomenta el acceso, permanencia y graduación de la educación superior y formación complementaria mediante la entrega de transferencias monetarias condicionadas y gestiona nuevas oportunidades para la movilidad social a través del empleo, emprendimiento y educación posgradual.",
      "Renta Joven comienza a operar en 2024 y estará integrado al sistema de transferencias establecido por el Plan Nacional de Desarrollo Colombia Potencia Mundial de la Vida.",
      "Tener entre 14 y 28 años.",
      "Estar registrado en el Sisbén vigente o el instrumento de focalización que haga sus veces, con una clasificación como grupo poblacional en situación de pobreza extrema, pobreza y vulnerabilidad.",
      "Estar matriculado en un proceso de formación complementaria o educación superior en los niveles técnico, tecnólogo o universitario (pregrado) en modalidad presencial, distancia tradicional, o virtualidad.",
      "Los procesos de inscripción e ingreso al Programa son TOTALMENTE GRATUITOS y serán publicados por los canales oficiales de Prosperidad Social.",
    ],
    sourceUrl: "https://prosperidadsocial.gov.co/sgpp/transferencias/renta-joven/",
  },
] as const;

export type OfficialProgramLead = {
  leadId: string;
  title: string;
  category: "education" | "housing";
  sourceDate: string | null;
  observedOn: string;
  reasonForReview: string;
  evidence: readonly string[];
  sourceUrl: string;
  relatedCatalogKey: string | null;
};

export const officialProgramLeads: readonly OfficialProgramLead[] = [
  {
    leadId: "mi-casa-ya-status-refresh",
    title: "Mi Casa Ya: confirmar estado actual y condiciones",
    category: "housing",
    sourceDate: "2022-08-30",
    observedOn: "2026-12-10",
    reasonForReview: "La ficha oficial consultada está fechada en 2022 y no identifica una edición, una ventana actual de inscripción ni un estado vigente.",
    evidence: [
      "Modificado el Mar, 30/08/2022 - 07:21",
      "Tipo programa: Vivienda",
    ],
    sourceUrl: "https://ventanilla.minvivienda.gov.co/es/programa/mi-casa-ya",
    relatedCatalogKey: null,
  },
  {
    leadId: "icetex-2027-1-private-sostenimiento-scope",
    title: "ICETEX 2027-1: precisar alcance de sostenimiento en IES privadas",
    category: "education",
    sourceDate: "2026-12-04",
    observedOn: "2026-12-10",
    reasonForReview: "La mención de IES públicas y privadas podría ampliar el alcance frente a la ficha existente de IES públicas; confirmar si corresponde a una línea separada antes de proponer otra edición.",
    evidence: [
      "En el marco de la convocatoria 2027-1, se financiarán créditos educativos para la modalidad de sostenimiento para IES públicas y privadas hasta 5 SMLMV.",
      "el formulario de solicitud de crédito podrá cerrar antes de las fechas estipuladas",
    ],
    sourceUrl: "https://web.icetex.gov.co/calendario-de-pregrado",
    relatedCatalogKey: "icetex-pregrado-ies-publicas:2027-1",
  },
  {
    leadId: "meta-mi-casa-segura-2026-2-live-form",
    title: "Mi Casa Segura Meta 2026-2: confirmar operación del formulario",
    category: "housing",
    sourceDate: null,
    observedOn: "2026-12-10",
    reasonForReview: "El portal oficial lista la edición ya catalogada con fecha fin del 15 de diciembre, pero no confirma que el formulario continúe operativo; no se crea una edición duplicada.",
    evidence: [
      "MI CASA SEGURA-SUBSIDIOS COMPLEMENTARIOS 2026-2",
      "Fecha fin: 15/12/2026 23:12",
    ],
    sourceUrl: "https://vivienda.meta.gov.co/",
    relatedCatalogKey: "mi-casa-segura-meta:2026-2",
  },
];

export function uniqueOfficialPageReviewCandidates(
  candidates: readonly OfficialPageReviewCandidate[],
) {
  const seen = new Set<string>();
  return candidates.filter((candidate) => {
    const key = `${candidate.canonicalProgramId}\0${candidate.editionId ?? "evergreen"}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function removeCandidatesAlreadyInDiscoveryQueue(
  candidates: readonly OfficialPageReviewCandidate[],
  reviewedSourceUrls: readonly string[],
) {
  const reviewed = new Set(reviewedSourceUrls);
  return uniqueOfficialPageReviewCandidates(candidates)
    .filter((candidate) => !reviewed.has(candidate.sourceUrl));
}
