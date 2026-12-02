import { readFile, readdir } from "node:fs/promises";
import { expect, it, vi } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import {
  registerInderSource,
  upsertInderOfferRecords,
} from "../../src/repositories/inder-offers";
import { runInderOfferSyncPage } from "../../src/services/inder-sync";

const offer = {
  row_id: "soda-row-24262",
  id: "24262",
  nombre_oferta: "2026-08688",
  nombre_proyecto: "Servicio de escuelas deportivas",
  nombre_estrategia: "Desarrollo deportivo",
  fecha_inicial: "2026-10-21T00:00:00.000",
  fecha_final: "2026-12-31T00:00:00.000",
  estado: "Activo",
  disciplina: "Fútbol",
  nombre_comuna: "Comuna 12",
};

async function createDatabase() {
  const postgres = new PGlite();
  const migrations = (await readdir("drizzle"))
    .filter((name) => /^\d{4}_.+\.sql$/.test(name))
    .sort();
  for (const migration of migrations) {
    await postgres.exec(await readFile(`drizzle/${migration}`, "utf8"));
  }
  const db = drizzle(postgres);
  const sourceId = await registerInderSource(db);
  return { postgres, db, sourceId };
}

const at = (day: number) => new Date(`2026-12-${String(day).padStart(2, "0")}T22:00:00.000Z`);

it("versions INDER offer changes idempotently without creating benefit rounds", async () => {
  const { postgres, db, sourceId } = await createDatabase();
  try {
    const attribution = await postgres.query<{
      name: string;
      canonical_url: string;
      license: string;
    }>(`
      SELECT entities.name, sources.canonical_url, sources.license
      FROM data_sources sources
      JOIN government_entities entities ON entities.id = sources.entity_id
      WHERE sources.id = $1
    `, [sourceId]);
    expect(attribution.rows).toEqual([{
      name: "Instituto de Deportes y Recreación de Medellín, Antioquia",
      canonical_url: "https://www.datos.gov.co/d/kvs2-zsr7",
      license: "https://creativecommons.org/licenses/by-sa/4.0/",
    }]);

    const request = vi.fn<typeof fetch>().mockResolvedValue(Response.json([offer]));
    await expect(runInderOfferSyncPage(db, {
      sourceId, pageSize: 2, request, now: () => at(1),
    })).resolves.toMatchObject({
      pageOffset: 0,
      checkpoint: "committed",
    });

    const stored = {
      rowId: "soda-row-24262",
      offerId: "24262",
      offerCode: "2026-08688",
      project: "Servicio de escuelas deportivas",
      strategy: "Desarrollo deportivo",
      activityStartsOn: "2026-10-21",
      activityEndsOn: "2026-12-31",
      providerStatus: "Activo",
      discipline: "Fútbol",
      comuna: "Comuna 12",
    };
    const snapshot = {
      offerId: "24262",
      socrataRowId: "soda-row-24262",
      offerCode: "2026-08688",
      project: "Servicio de escuelas deportivas",
      strategy: "Desarrollo deportivo",
      activityStartsOn: "2026-10-21",
      activityEndsOn: "2026-12-31",
      providerStatus: "Activo",
      discipline: "Fútbol",
      comuna: "Comuna 12",
    };
    await upsertInderOfferRecords(db, { sourceId, offers: [stored], verifiedAt: at(2) });
    await upsertInderOfferRecords(db, {
      sourceId,
      offers: [{ ...stored, providerStatus: "Inactivo" }],
      verifiedAt: at(3),
    });

    const versions = await postgres.query<{
      change_type: string;
      snapshot: { offerCode: string; providerStatus: string };
    }>(`
      SELECT change_type, snapshot
      FROM inder_offer_versions
      WHERE source_id = $1
      ORDER BY id
    `, [sourceId]);
    expect(versions.rows).toEqual([
      {
        change_type: "new",
        snapshot,
      },
      {
        change_type: "changed",
        snapshot: {
          ...snapshot,
          providerStatus: "Inactivo",
        },
      },
    ]);

    const records = await postgres.query<{ offer_id: string; provider_status: string }>(
      "SELECT offer_id, provider_status FROM inder_offer_records WHERE source_id = $1",
      [sourceId],
    );
    expect(records.rows).toEqual([{ offer_id: "24262", provider_status: "Inactivo" }]);
    expect((await postgres.query("SELECT * FROM source_record_versions")).rows).toHaveLength(0);
    expect((await postgres.query("SELECT * FROM program_rounds")).rows).toHaveLength(0);
    expect((await postgres.query("SELECT * FROM suit_procedure_records")).rows).toHaveLength(0);
    expect((await postgres.query("SELECT * FROM minvivienda_assignment_records")).rows).toHaveLength(0);
  } finally {
    await postgres.close();
  }
}, 120_000);
