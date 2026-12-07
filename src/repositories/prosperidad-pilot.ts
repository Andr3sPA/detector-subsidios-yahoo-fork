import { findRoundFacts } from "../services/round-facts";
import { prosperidadTelasSnapshot } from "../services/sources/prosperidad-telas";
import { saveOfficialRound, type RoundWriteMode } from "./official-round";

export async function saveProsperidadTelasRound(
  db: Parameters<typeof saveOfficialRound>[0],
  verifiedAt: Date,
  mode: RoundWriteMode = "upsert",
) {
  await saveOfficialRound(db, verifiedAt, {
    ...prosperidadTelasSnapshot.evidence,
    edition: prosperidadTelasSnapshot.edition,
    entitySlug: "prosperidad-social",
    entityName: "Departamento Administrativo para la Prosperidad Social",
    entityUrl: "https://prosperidadsocial.gov.co/",
    programName: "Entrega de telas a unidades productivas",
    format: "html",
    benefitType: "subsidy",
    coverage: ["nacional"],
    requirements: findRoundFacts(
      prosperidadTelasSnapshot.programSlug,
      prosperidadTelasSnapshot.edition,
    )?.requirements,
    financingText: "Entrega en especie de rollos de tela y formación asociativa. La nota de apertura informó un valor global superior a $100.000 millones para las existencias, sin monto asignado por organización.",
    closesAt: null,
    closesOn: prosperidadTelasSnapshot.evidence.endsOn,
  }, mode);
}
