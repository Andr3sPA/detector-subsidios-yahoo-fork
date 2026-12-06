import { programEvidenceSchema } from "../services/sources/program-evidence";
import { saveOfficialRound, type RoundWriteMode } from "./official-round";

const shared = {
  kind: "registration",
  edition: "2027-1",
  sourceUrl: "https://web.icetex.gov.co/calendario-de-pregrado",
  publishedOn: "2026-12-04",
  startsOn: "2026-11-03",
};

export const icetexUndergrad2027Rounds = [
  {
    programId: "icetex-pregrado-talento-stem",
    programName: "Crédito educativo de pregrado · Plan Talento STEM",
    line: "Plan Talento STEM",
    endsOn: "2027-02-19",
  },
  {
    programId: "icetex-pregrado-ciencias-salud",
    programName: "Crédito educativo de pregrado · Ciencias de la Salud",
    line: "Plan Ciencias de la Salud",
    endsOn: "2027-02-19",
  },
  {
    programId: "icetex-pregrado-impulso-desarrollo",
    programName: "Crédito educativo de pregrado · Impulso al Desarrollo Integral y Sostenible",
    line: "Plan Impulso al Desarrollo Integral y Sostenible",
    endsOn: "2027-02-19",
  },
  {
    programId: "icetex-pregrado-ciencias-sociales-educacion",
    programName: "Crédito educativo de pregrado · Ciencias Sociales y Educación",
    line: "Plan Ciencias Sociales y Educación",
    endsOn: "2027-02-19",
  },
  {
    programId: "icetex-pregrado-ies-publicas",
    programName: "Crédito educativo de pregrado · Financiación IES públicas",
    line: "Financiación IES públicas",
    endsOn: "2027-02-19",
  },
  {
    programId: "icetex-pregrado-formacion-medicina",
    programName: "Crédito educativo de pregrado · Formación en Medicina",
    line: "Plan Formación en Medicina",
    endsOn: "2026-11-20",
  },
].map((round) => ({ ...shared, ...round }));

export async function saveIcetexUndergrad2027Rounds(
  db: Parameters<typeof saveOfficialRound>[0],
  verifiedAt: Date,
  mode: RoundWriteMode = "upsert",
  programId?: string,
) {
  for (const round of icetexUndergrad2027Rounds.filter((item) => programId === undefined || item.programId === programId)) {
    const evidence = programEvidenceSchema.parse({
      kind: round.kind,
      programId: round.programId,
      sourceUrl: round.sourceUrl,
      publishedOn: round.publishedOn,
      startsOn: round.startsOn,
      endsOn: round.endsOn,
    });
    await saveOfficialRound(db, verifiedAt, {
      ...evidence,
      edition: round.edition,
      entitySlug: "icetex",
      entityName: "Instituto Colombiano de Crédito Educativo y Estudios Técnicos en el Exterior",
      entityUrl: "https://web.icetex.gov.co/",
      programName: round.programName,
      format: "html",
      benefitType: "financing",
      coverage: ["nacional"],
      closesAt: null,
      closesOn: evidence.endsOn,
    }, mode);
  }
}
