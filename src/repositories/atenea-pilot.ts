import type { connectDatabase } from "../db";
import { findRoundFacts } from "../services/round-facts";
import { programEvidenceSchema } from "../services/sources/program-evidence";
import { saveOfficialRound, type RoundWriteMode } from "./official-round";

const evidence = programEvidenceSchema.parse({
  kind: "registration",
  programId: "talento-capital-formacion",
  sourceUrl: "https://www.agenciaatenea.gov.co/convocatorias/talento-capital-formacion-101",
  publishedOn: "2026-11-19",
  startsOn: "2026-11-23",
  endsOn: "2026-12-20",
});

export async function saveAteneaTrainingRound(
  db: Pick<ReturnType<typeof connectDatabase>, "execute">,
  verifiedAt: Date,
  mode: RoundWriteMode = "upsert",
) {
  await saveOfficialRound(db, verifiedAt, {
    ...evidence,
    edition: "10.1",
    entitySlug: "atenea",
    entityName: "Agencia Atenea",
    entityUrl: "https://www.agenciaatenea.gov.co/",
    programName: "Talento Capital Formación",
    format: "html",
    benefitType: "free_training",
    coverage: ["bogota"],
    requirements: findRoundFacts("talento-capital-formacion", "10.1")?.requirements,
    financingText: "Atenea ofrece 500 cupos sin costo. La certificación de industria es gratuita para quienes cumplan al menos 63 de las 90 horas.",
    opensAt: `${evidence.startsOn}T15:00:00-05:00`,
    closesAt: `${evidence.endsOn}T23:59:00-05:00`,
    closesOn: null,
  }, mode);
}
