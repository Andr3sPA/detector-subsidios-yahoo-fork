import type { connectDatabase } from "../db";
import { programEvidenceSchema } from "../services/sources/program-evidence";
import { saveOfficialRound } from "./official-round";

const evidence = programEvidenceSchema.parse({
  kind: "registration",
  programId: "fondo-emprender-sena",
  sourceUrl: "https://historico.sena.edu.co/es-co/trabajo/FONDOEMPRENDER1/2026/MAYO/Convocatoria%20No%20309_EL%20PE%C3%91OL%20%20(13-05-2026)%20(2).pdf",
  publishedOn: "2026-05-14",
  startsOn: "2026-05-14",
  endsOn: "2026-06-11",
});

export async function saveSenaPilot(
  db: Pick<ReturnType<typeof connectDatabase>, "execute">,
  verifiedAt: Date,
) {
  await saveOfficialRound(db, verifiedAt, {
    ...evidence, edition: "309 · El Peñol, Antioquia",
    entitySlug: "sena", entityName: "Servicio Nacional de Aprendizaje",
    entityUrl: "https://www.sena.edu.co/", programName: "Fondo Emprender",
    format: "pdf", benefitType: "financing",
    closesAt: null, closesOn: evidence.endsOn,
  });
}
