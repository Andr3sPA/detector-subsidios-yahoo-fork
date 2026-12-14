import { eq, type SQL } from "drizzle-orm";
import { icetexChinaEdition, icetexChinaFinancing, icetexChinaRounds } from "../services/sources/icetex-china";
import { icetexInternationalAwardRounds } from "../services/sources/icetex-international-awards";
import { antCampoMilagroSucre } from "../services/sources/ant-campo-milagro";
import { saveOfficialRound } from "./official-round";
import type { connectDatabase } from "../db";
import { programRounds, programs } from "../db/schema";
import { saveAteneaTrainingRound } from "./atenea-pilot";
import { icetexUndergrad2027Rounds, saveIcetexUndergrad2027Rounds } from "./icetex-pilot";
import { saveMetaHousingRound } from "./meta-housing";
import { saveProsperidadTelasRound } from "./prosperidad-pilot";
import { saveSapienciaPilot } from "./sapiencia-pilot";
import { seedOfficialStatusObservations } from "./program-round-status-observations";
import {
  saveSenaNationalPilot, saveSenaPilot, saveSenaSanAgustinRound, saveSenaVolverACrecerRound,
} from "./sena-pilot";

type CatalogDatabase = Pick<ReturnType<typeof connectDatabase>, "select"> & {
  execute: (query: SQL) => PromiseLike<unknown>;
};

export async function seedCatalog(
  db: CatalogDatabase,
  { reconcileExisting = false }: { reconcileExisting?: boolean } = {},
) {
  const existing = await db.select({ programSlug: programs.slug, edition: programRounds.edition })
    .from(programRounds).innerJoin(programs, eq(programs.id, programRounds.programId));
  const existingKeys = new Set(existing.map(({ programSlug, edition }) => `${programSlug}\0${edition}`));
  const mode = reconcileExisting ? "upsert" : "insert";

  // Las fechas corresponden al registro de la revisión en el repositorio.
  const seeds = [
    [antCampoMilagroSucre.programId, antCampoMilagroSucre.edition, () => saveOfficialRound(db, new Date("2026-12-13T12:00:00-05:00"), {
      ...antCampoMilagroSucre,
      entitySlug: "ant",
      entityName: "Agencia Nacional de Tierras",
      entityUrl: "https://www.ant.gov.co/",
      format: "html", benefitType: "financing", coverage: ["sucre"],
      closesAt: null,
    }, mode)],
    ["fondos-sapiencia-pregrados", "2027-1", () => saveSapienciaPilot(db, new Date("2026-11-26T21:18:08-05:00"), "2027-1", mode)],
    ["fondos-sapiencia-pregrados", "2026-1", () => saveSapienciaPilot(db, new Date("2026-11-27T07:34:13-05:00"), "2026-1", mode)],
    ["fondo-emprender-sena", "309 · El Peñol, Antioquia", () => saveSenaPilot(db, new Date("2026-11-27T12:02:40-05:00"), mode)],
    ["fondo-emprender-sena", "162 · Indígenas", () => saveSenaNationalPilot(db, new Date("2026-11-27T19:12:00-05:00"), mode)],
    ["fondo-emprender-sena", "329 · San Agustín, Huila", () => saveSenaSanAgustinRound(db, new Date("2026-11-27T19:18:41-05:00"), mode)],
    ["fondo-emprender-sena", "168 · Volver a Crecer", () => saveSenaVolverACrecerRound(db, new Date("2026-11-27T19:35:47-05:00"), mode)],
    ["prosperidad-social-entrega-telas", "2025 · Entrega de telas", () => saveProsperidadTelasRound(db, new Date("2026-12-07T09:46:17-05:00"), mode)],
    ["talento-capital-formacion", "10.1", () => saveAteneaTrainingRound(db, new Date("2026-11-28T00:31:34-05:00"), mode)],
    ["mi-casa-segura-meta", "2026-2", () => saveMetaHousingRound(db, new Date("2026-11-28T09:00:39-05:00"), mode)],
    ...icetexUndergrad2027Rounds.map((round) => [round.programId, round.edition, () => saveIcetexUndergrad2027Rounds(
      db, new Date("2026-12-06T09:08:03-05:00"), mode, round.programId,
    )] as const),
    ...icetexChinaRounds.map(({ programId, programName, sourceUrl }) => [
      programId, icetexChinaEdition, () => saveOfficialRound(db, new Date("2026-12-13T12:00:00-05:00"), {
        programId, programName, sourceUrl, edition: icetexChinaEdition,
        entitySlug: "icetex",
        entityName: "Instituto Colombiano de Crédito Educativo y Estudios Técnicos en el Exterior",
        entityUrl: "https://web.icetex.gov.co/",
        format: "html", benefitType: "financing", coverage: ["nacional"],
        startsOn: "2026-11-18", publishedOn: "2026-11-26",
        closesAt: "2027-01-22T13:00:00-05:00", closesOn: null,
        financingText: icetexChinaFinancing,
      }, mode),
    ] as const),
    ...icetexInternationalAwardRounds.map(({ programId, programName, sourceUrl, edition, startsOn, publishedOn, closesAt, closesOn, financingText }) => [
      programId, edition, () => saveOfficialRound(db, new Date("2026-12-13T12:00:00-05:00"), {
        programId, programName, sourceUrl, edition, startsOn, publishedOn, closesAt, financingText,
        entitySlug: "icetex",
        entityName: "Instituto Colombiano de Crédito Educativo y Estudios Técnicos en el Exterior",
        entityUrl: "https://web.icetex.gov.co/",
        format: "html", benefitType: "financing", coverage: ["nacional"],
        closesOn,
      }, mode),
    ] as const),
  ] as const;

  let attempted = 0;
  let alreadyPresent = 0;
  for (const [programSlug, edition, save] of seeds) {
    if (existingKeys.has(`${programSlug}\0${edition}`)) {
      alreadyPresent++;
      if (!reconcileExisting) continue;
    } else {
      attempted++;
    }

    await save();
  }

  const observations = await seedOfficialStatusObservations(db);
  return { attempted, existing: alreadyPresent, observations };
}
