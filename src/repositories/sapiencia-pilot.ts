import { saveOfficialRound, type RoundWriteMode } from "./official-round";
import type { connectDatabase } from "../db";
import { programEvidenceSchema } from "../services/sources/program-evidence";

const editions = {
  "2027-1": {
    kind: "registration",
    programId: "fondos-sapiencia-pregrados",
    sourceUrl: "https://sapiencia.gov.co/832-nuevos-cupos-creditos-condonables-para-educacion-superior/",
    publishedOn: "2026-10-29",
    startsOn: "2026-10-29",
    endsOn: "2026-11-19",
  },
  "2026-1": {
    kind: "registration",
    programId: "fondos-sapiencia-pregrados",
    sourceUrl: "https://sapiencia.gov.co/alcaldia-de-medellin-359-cupos-creditos-condonables-educacion-superior/",
    publishedOn: "2025-10-27",
    startsOn: "2025-10-27",
    endsOn: "2025-11-20",
  },
} as const;

export async function saveSapienciaPilot(
  db: Pick<ReturnType<typeof connectDatabase>, "execute">,
  verifiedAt: Date,
  edition: keyof typeof editions = "2027-1",
  mode: RoundWriteMode = "upsert",
) {
  const evidence = programEvidenceSchema.parse(editions[edition]);
  const closingTime = `${evidence.endsOn}T12:00:00-05:00`;
  await saveOfficialRound(db, verifiedAt, {
    ...evidence, edition,
    entitySlug: "sapiencia",
    entityName: "Agencia de Educación Postsecundaria de Medellín",
    entityUrl: "https://sapiencia.gov.co/",
    programName: "Fondos Sapiencia Pregrados",
    format: "html", benefitType: "forgivable_credit", coverage: ["medellin"],
    financingText: edition === "2027-1"
      ? "El anuncio informó 832 cupos, con 136 financiados con recursos ordinarios y 696 por Presupuesto Participativo."
      : "Sapiencia anunció 359 cupos para esta edición.",
    closesAt: closingTime, closesOn: null,
  }, mode);
}
