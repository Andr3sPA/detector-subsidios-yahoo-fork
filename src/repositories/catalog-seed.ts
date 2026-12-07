import { eq } from "drizzle-orm";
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

export async function seedCatalog(db: Pick<ReturnType<typeof connectDatabase>, "select" | "execute">) {
  const existing = await db.select({ programSlug: programs.slug, edition: programRounds.edition })
    .from(programRounds).innerJoin(programs, eq(programs.id, programRounds.programId));

  // Las fechas corresponden al registro de la revisión en el repositorio.
  const seeds = [
    ["fondos-sapiencia-pregrados", "2027-1", () => saveSapienciaPilot(db, new Date("2026-11-26T21:18:08-05:00"), "2027-1", "insert")],
    ["fondos-sapiencia-pregrados", "2026-1", () => saveSapienciaPilot(db, new Date("2026-11-27T07:34:13-05:00"), "2026-1", "insert")],
    ["fondo-emprender-sena", "309 · El Peñol, Antioquia", () => saveSenaPilot(db, new Date("2026-11-27T12:02:40-05:00"), "insert")],
    ["fondo-emprender-sena", "162 · Indígenas", () => saveSenaNationalPilot(db, new Date("2026-11-27T19:12:00-05:00"), "insert")],
    ["fondo-emprender-sena", "329 · San Agustín, Huila", () => saveSenaSanAgustinRound(db, new Date("2026-11-27T19:18:41-05:00"), "insert")],
    ["fondo-emprender-sena", "168 · Volver a Crecer", () => saveSenaVolverACrecerRound(db, new Date("2026-11-27T19:35:47-05:00"), "insert")],
    ["prosperidad-social-entrega-telas", "2025 · Entrega de telas", () => saveProsperidadTelasRound(db, new Date("2026-12-07T09:46:17-05:00"), "insert")],
    ["talento-capital-formacion", "10.1", () => saveAteneaTrainingRound(db, new Date("2026-11-28T00:31:34-05:00"), "insert")],
    ["mi-casa-segura-meta", "2026-2", () => saveMetaHousingRound(db, new Date("2026-11-28T09:00:39-05:00"), "insert")],
    ...icetexUndergrad2027Rounds.map((round) => [round.programId, round.edition, () => saveIcetexUndergrad2027Rounds(
      db, new Date("2026-12-06T09:08:03-05:00"), "insert", round.programId,
    )] as const),
  ] as const;

  let attempted = 0;
  for (const [programSlug, edition, save] of seeds) {
    if (existing.some((round) => round.programSlug === programSlug && round.edition === edition)) continue;

    await save();
    attempted++;
  }

  const observations = await seedOfficialStatusObservations(db);
  return { attempted, existing: seeds.length - attempted, observations };
}
