import type { connectDatabase } from "../db";
import { findRoundFacts } from "../services/round-facts";
import { programEvidenceSchema } from "../services/sources/program-evidence";
import { saveOfficialRound, type RoundWriteMode } from "./official-round";

export const senaVolverACrecerSnapshot = {
  stableId: "168-2026",
  edition: "168 · Volver a Crecer",
  evidence: programEvidenceSchema.parse({
    kind: "registration",
    programId: "fondo-emprender-sena",
    sourceUrl: "https://www.fondoemprender.com/SitePages/FondoEmprenderConv1682026.aspx",
    publishedOn: "2026-10-27",
    startsOn: "2026-10-27",
    endsOn: "2026-12-30",
  }),
  closesAt: "2026-12-30T18:00:00-05:00",
} as const;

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
  mode: RoundWriteMode = "upsert",
) {
  await saveOfficialRound(db, verifiedAt, {
    ...evidence, edition: "309 · El Peñol, Antioquia",
    entitySlug: "sena", entityName: "Servicio Nacional de Aprendizaje",
    entityUrl: "https://www.sena.edu.co/", programName: "Fondo Emprender",
    format: "pdf", benefitType: "financing", coverage: ["el-penol"],
    financingText: "Las bases indican un presupuesto total de $711.750.000 COP para la convocatoria.",
    closesAt: null, closesOn: evidence.endsOn,
  }, mode);
}

export async function saveSenaNationalPilot(
  db: Pick<ReturnType<typeof connectDatabase>, "execute">,
  verifiedAt: Date,
  mode: RoundWriteMode = "upsert",
) {
  const national = programEvidenceSchema.parse({
    kind: "registration",
    programId: "fondo-emprender-sena",
    sourceUrl: "https://www.fondoemprender.com/SitePages/FondoEmprenderConv1622026.aspx",
    publishedOn: "2026-03-09",
    startsOn: "2026-03-02",
    endsOn: "2026-04-30",
  });
  await saveOfficialRound(db, verifiedAt, {
    ...national, edition: "162 · Indígenas",
    entitySlug: "sena", entityName: "Servicio Nacional de Aprendizaje",
    entityUrl: "https://www.sena.edu.co/", programName: "Fondo Emprender",
    format: "html", benefitType: "financing", coverage: ["nacional"],
    financingText: "Fondo Emprender publicó un presupuesto total de $8.000.000.000 COP para la convocatoria.",
    closesAt: null, closesOn: national.endsOn,
  }, mode);
}

export async function saveSenaSanAgustinRound(
  db: Pick<ReturnType<typeof connectDatabase>, "execute">,
  verifiedAt: Date,
  mode: RoundWriteMode = "upsert",
) {
  const sanAgustin = programEvidenceSchema.parse({
    kind: "registration",
    programId: "fondo-emprender-sena",
    sourceUrl: "https://www.fondoemprender.com/SitePages/FondoEmprenderConv3292026.aspx",
    publishedOn: "2026-11-13",
    startsOn: "2026-11-13",
    endsOn: "2026-11-20",
  });
  await saveOfficialRound(db, verifiedAt, {
    ...sanAgustin, edition: "329 · San Agustín, Huila",
    entitySlug: "sena", entityName: "Servicio Nacional de Aprendizaje",
    entityUrl: "https://www.sena.edu.co/", programName: "Fondo Emprender",
    format: "html", benefitType: "financing", coverage: ["san-agustin"],
    financingText: "Presupuesto total de $711.750.000 COP. Las bases asignan al menos el 70 % a iniciativas asociativas.",
    closesAt: null, closesOn: sanAgustin.endsOn,
  }, mode);
}

export async function saveSenaVolverACrecerRound(
  db: Pick<ReturnType<typeof connectDatabase>, "execute">,
  verifiedAt: Date,
  mode: RoundWriteMode = "upsert",
) {
  await saveOfficialRound(db, verifiedAt, {
    ...senaVolverACrecerSnapshot.evidence, edition: senaVolverACrecerSnapshot.edition,
    entitySlug: "sena", entityName: "Servicio Nacional de Aprendizaje",
    entityUrl: "https://www.sena.edu.co/", programName: "Fondo Emprender",
    format: "html", benefitType: "financing",
    coverage: ["caldas", "choco", "quindio", "risaralda", "tolima", "valle-del-cauca"],
    requirements: findRoundFacts("fondo-emprender-sena", "168 · Volver a Crecer")?.requirements,
    financingText: "Presupuesto total de $34.140.799.482 COP. Los montos por proyecto y las condiciones de condonación se detallan en los términos oficiales.",
    closesAt: senaVolverACrecerSnapshot.closesAt, closesOn: null,
  }, mode);
}
