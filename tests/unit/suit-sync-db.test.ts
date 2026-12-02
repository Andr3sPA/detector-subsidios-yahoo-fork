import { readFile, readdir } from "node:fs/promises";
import { expect, it, vi } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { getSourceSyncResumeOffset } from "../../src/repositories/source-sync";
import {
  registerSuitSource,
  upsertSuitProcedureRecords,
} from "../../src/repositories/suit-procedures";
import { runSuitSyncPage } from "../../src/services/suit-sync";

const procedure = (procedureNumber: string) => ({
  row_id: `soda-row-${procedureNumber}`,
  n_mero_unico: procedureNumber,
  nombre_del_tr_mite_u_otro: "Inscripción en el registro",
  nombre_de_la_entidad: "Entidad de prueba",
  fecha_de_actualizaci_n: "2026-11-30T12:00:00.000",
});

async function createDatabase() {
  const postgres = new PGlite();
  const migrations = (await readdir("drizzle"))
    .filter((name) => /^\d{4}_.+\.sql$/.test(name))
    .sort();
  for (const migration of migrations) {
    await postgres.exec(await readFile(`drizzle/${migration}`, "utf8"));
  }
  const db = drizzle(postgres);
  const sourceId = await registerSuitSource(db);
  return { postgres, db, sourceId };
}

const now = () => new Date("2026-12-01T22:00:00.000Z");

it("replays an uncheckpointed SUIT page without duplicating a procedure", async () => {
  const { postgres, db, sourceId } = await createDatabase();
  try {
    await postgres.exec(`
      CREATE SEQUENCE fail_first_suit_checkpoint_sequence START 1;
      CREATE FUNCTION fail_first_suit_checkpoint_write() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF nextval('fail_first_suit_checkpoint_sequence') = 1 THEN
          RAISE EXCEPTION 'injected checkpoint failure';
        END IF;
        RETURN NEW;
      END;
      $$;
      CREATE TRIGGER fail_first_suit_checkpoint
      BEFORE INSERT OR UPDATE ON sync_checkpoints
      FOR EACH ROW EXECUTE FUNCTION fail_first_suit_checkpoint_write();
    `);
    const request = vi.fn<typeof fetch>().mockImplementation(async () =>
      Response.json([procedure("SUIT-001")]),
    );
    const run = () => runSuitSyncPage(db, {
      sourceId,
      pageSize: 1,
      request,
      now,
    });

    await expect(run()).rejects.toThrow();
    expect(await getSourceSyncResumeOffset(db, sourceId)).toBe(0);
    await expect(run()).resolves.toMatchObject({ pageOffset: 0, checkpoint: "committed" });

    const records = await postgres.query<{
      procedure_number: string;
      external_id: string;
      title: string;
    }>(`
      SELECT procedure_number, external_id, title
      FROM suit_procedure_records
      WHERE source_id = $1
    `, [sourceId]);
    expect(records.rows).toEqual([{
      procedure_number: "SUIT-001",
      external_id: "soda-row-SUIT-001",
      title: "Inscripción en el registro",
    }]);
    const versions = await postgres.query<{ count: string }>(
      "SELECT count(*)::text AS count FROM source_record_versions WHERE source_id = $1",
      [sourceId],
    );
    expect(versions.rows).toEqual([{ count: "1" }]);
    expect(await getSourceSyncResumeOffset(db, sourceId)).toBe(1);
  } finally {
    await postgres.close();
  }
}, 120_000);

it("commits page checkpoints and preserves SUIT source attribution", async () => {
  const { postgres, db, sourceId } = await createDatabase();
  try {
    const request = vi.fn<typeof fetch>().mockImplementation(async (input) => {
      const url = input instanceof URL ? input : new URL(String(input));
      const offset = Number(url.searchParams.get("$offset"));
      return Response.json(offset < 2 ? [procedure(`SUIT-00${offset + 1}`)] : []);
    });

    await expect(runSuitSyncPage(db, { sourceId, pageSize: 1, request, now }))
      .resolves.toMatchObject({ pageOffset: 0, nextOffset: 1 });
    expect(await getSourceSyncResumeOffset(db, sourceId)).toBe(1);
    await expect(runSuitSyncPage(db, { sourceId, pageSize: 1, request, now }))
      .resolves.toMatchObject({ pageOffset: 1, nextOffset: 2 });
    await expect(runSuitSyncPage(db, { sourceId, pageSize: 1, request, now }))
      .resolves.toMatchObject({ pageOffset: 2, nextOffset: null });

    const attribution = await postgres.query<{
      name: string;
      license: string;
      count: string;
    }>(`
      SELECT entity.name, source.license, count(record.procedure_number)::text AS count
      FROM data_sources source
      JOIN government_entities entity ON entity.id = source.entity_id
      LEFT JOIN suit_procedure_records record ON record.source_id = source.id
      WHERE source.id = $1
      GROUP BY entity.name, source.license
    `, [sourceId]);
    expect(attribution.rows).toEqual([{
      name: "Departamento Administrativo de la Función Pública",
      license: "https://creativecommons.org/licenses/by-sa/4.0/",
      count: "2",
    }]);
    const checkpoint = await postgres.query<{
      last_page_offset: number;
      next_offset: number | null;
      is_complete: boolean;
    }>(
      "SELECT last_page_offset, next_offset, is_complete FROM sync_checkpoints WHERE source_id = $1",
      [sourceId],
    );
    expect(checkpoint.rows).toEqual([{
      last_page_offset: 2,
      next_offset: null,
      is_complete: true,
    }]);
    expect(request.mock.calls.map(([input]) => {
      const url = input instanceof URL ? input : new URL(String(input));
      return Number(url.searchParams.get("$offset"));
    })).toEqual([0, 1, 2]);
  } finally {
    await postgres.close();
  }
}, 120_000);

it("rejects permanent SODA responses without retrying or advancing the checkpoint", async () => {
  const { postgres, db, sourceId } = await createDatabase();
  try {
    const request = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 404 }));
    await expect(runSuitSyncPage(db, { sourceId, pageSize: 1, request, now }))
      .rejects.toThrow("SUIT respondió con HTTP 404.");

    expect(request).toHaveBeenCalledTimes(1);
    expect(await getSourceSyncResumeOffset(db, sourceId)).toBe(0);
    const jobs = await postgres.query<{ status: string; error_code: string }>(
      "SELECT status, error_code FROM sync_jobs WHERE source_id = $1",
      [sourceId],
    );
    expect(jobs.rows).toEqual([{ status: "failed", error_code: "PAGE_FETCH_FAILED" }]);
  } finally {
    await postgres.close();
  }
}, 120_000);

it("does not persist or checkpoint pages with rejected procedure records", async () => {
  const { postgres, db, sourceId } = await createDatabase();
  try {
    const request = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json([{ row_id: "missing-required-fields" }]),
    );
    await expect(runSuitSyncPage(db, { sourceId, pageSize: 1, request, now }))
      .rejects.toThrow("La fuente devolvió 1 registros inválidos.");

    expect(await getSourceSyncResumeOffset(db, sourceId)).toBe(0);
    const results = await postgres.query<{ checkpoints: string; records: string }>(`
      SELECT
        (SELECT count(*)::text FROM sync_checkpoints WHERE source_id = $1) AS checkpoints,
        (SELECT count(*)::text FROM suit_procedure_records WHERE source_id = $1) AS records
    `, [sourceId]);
    expect(results.rows).toEqual([{ checkpoints: "0", records: "0" }]);
  } finally {
    await postgres.close();
  }
}, 120_000);

it("versions new and changed SUIT records once while ignoring unchanged rechecks", async () => {
  const { postgres, db, sourceId } = await createDatabase();
  try {
    const first = {
      rowId: "soda-row-SUIT-001",
      procedureNumber: "SUIT-001",
      title: "Inscripción en el registro",
      entity: "Entidad de prueba",
      sourceUpdatedAt: "2026-11-30T12:00:00.000",
    };
    const at = (day: number) => new Date(`2026-12-${String(day).padStart(2, "0")}T22:00:00.000Z`);
    const upsert = (procedure: typeof first, day: number) =>
      upsertSuitProcedureRecords(db, {
        sourceId,
        procedures: [procedure],
        verifiedAt: at(day),
      });

    await upsert(first, 1);
    await upsert(first, 2);
    const changed = { ...first, title: "Actualización oficial del trámite" };
    await upsert(changed, 3);
    await upsert(changed, 4);

    const versions = await postgres.query<{
      change_type: string;
      snapshot: { procedureNumber: string; title: string };
    }>(`
      SELECT change_type, snapshot
      FROM source_record_versions
      WHERE source_id = $1
      ORDER BY id
    `, [sourceId]);
    expect(versions.rows).toEqual([
      {
        change_type: "new",
        snapshot: {
          procedureNumber: "SUIT-001",
          externalId: "soda-row-SUIT-001",
          title: "Inscripción en el registro",
          entity: "Entidad de prueba",
          sourceUpdatedAt: "2026-11-30T12:00:00.000",
        },
      },
      {
        change_type: "changed",
        snapshot: {
          procedureNumber: "SUIT-001",
          externalId: "soda-row-SUIT-001",
          title: "Actualización oficial del trámite",
          entity: "Entidad de prueba",
          sourceUpdatedAt: "2026-11-30T12:00:00.000",
        },
      },
    ]);
  } finally {
    await postgres.close();
  }
}, 120_000);
