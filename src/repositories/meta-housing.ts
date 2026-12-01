import type { connectDatabase } from "../db";
import { findRoundFacts } from "../services/round-facts";
import { programEvidenceSchema } from "../services/sources/program-evidence";
import { saveOfficialRound, type RoundWriteMode } from "./official-round";

const evidence = programEvidenceSchema.parse({
  kind: "registration",
  programId: "mi-casa-segura-meta",
  sourceUrl: "https://devx.meta.gov.co/media/centrodocumentacion/2026/09/30/Resoluci%C3%B3n_014_de_2026.pdf",
  publishedOn: "2026-09-29",
  startsOn: "2026-06-22",
  endsOn: "2026-12-15",
});

export async function saveMetaHousingRound(
  db: Pick<ReturnType<typeof connectDatabase>, "execute">,
  verifiedAt: Date,
  mode: RoundWriteMode = "upsert",
) {
  await saveOfficialRound(db, verifiedAt, {
    ...evidence,
    edition: "2026-2",
    entitySlug: "gobernacion-meta",
    entityName: "Gobernación del Meta",
    entityUrl: "https://meta.gov.co/",
    programName: "Mi Casa Segura",
    format: "pdf",
    benefitType: "subsidy",
    coverage: ["villavicencio"],
    requirements: findRoundFacts("mi-casa-segura-meta", "2026-2")?.requirements,
    closesAt: null,
    closesOn: evidence.endsOn,
  }, mode);
}
