import { programEvidenceSchema } from "./program-evidence";

export const prosperidadTelasSnapshot = {
  stableId: "wp-page-38990",
  programSlug: "prosperidad-social-entrega-telas",
  edition: "2025 · Entrega de telas",
  evidence: programEvidenceSchema.parse({
    kind: "registration",
    programId: "prosperidad-social-entrega-telas",
    sourceUrl: "https://prosperidadsocial.gov.co/Noticias/prosperidad-social-abre-convocatoria-para-que-organizaciones-de-la-economia-popular-reciban-telas-como-insumos-productivos/",
    publishedOn: "2025-06-07",
    startsOn: "2025-06-06",
    endsOn: "2025-06-20",
  }),
} as const;
