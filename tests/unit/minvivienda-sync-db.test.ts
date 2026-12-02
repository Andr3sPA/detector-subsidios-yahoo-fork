import { readFile, readdir } from "node:fs/promises";
import { expect, it, vi } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { getSourceSyncResumeOffset } from "../../src/repositories/source-sync";
import {
  registerMinviviendaHousingSource,
  upsertMinviviendaHousingAssignments,
} from "../../src/repositories/minvivienda-assignments";
import {
  runMinviviendaHousingSyncPage,
  runMinviviendaHousingSyncPages,
} from "../../src/services/minvivienda-sync";

const assignment = (rowId: string) => ({
  row_id: rowId,
  municipio: "POPAYÁN",
  c_digo_divipola_municipio: "19001",
  departamento: "CAUCA",
  c_digo_divipola_departamento: "19",
  a_o_de_asignaci_n: "2020",
  estado_de_postulaci_n: "Asignados",
  programa: "MI CASA YA",
  hogares: "4",
  valor_asignado: "87780300",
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
  const sourceId = await registerMinviviendaHousingSource(db);
  return { postgres, db, sourceId };
}

const now = () => new Date("2026-12-01T22:00:00.000Z");

it("persists multiple pages in order and completes on the short final page", async () => {
  const { postgres, db, sourceId } = await createDatabase();
  try {
    const request = vi.fn<typeof fetch>().mockImplementation(async (input) => {
      const url = input instanceof URL ? input : new URL(String(input));
      const offset = Number(url.searchParams.get("$offset"));
      if (offset === 0) {
        return Response.json([assignment("multi-row-1"), assignment("multi-row-2")]);
      }
      return Response.json([assignment("multi-row-3")]);
    });

    await expect(runMinviviendaHousingSyncPages(db, {
      sourceId,
      pageSize: 2,
      request,
      now,
    })).resolves.toMatchObject({
      pageCount: 2,
      recordCount: 3,
      completed: true,
      nextOffset: null,
      pages: [
        { pageOffset: 0, recordCount: 2, nextOffset: 2, checkpoint: "committed" },
        { pageOffset: 2, recordCount: 1, nextOffset: null, checkpoint: "committed" },
      ],
    });

    const offsets = request.mock.calls.map(([input]) => {
      const url = input instanceof URL ? input : new URL(String(input));
      return Number(url.searchParams.get("$offset"));
    });
    expect(offsets).toEqual([0, 2]);
    const records = await postgres.query<{ external_id: string }>(
      "SELECT external_id FROM minvivienda_assignment_records ORDER BY external_id",
    );
    expect(records.rows).toHaveLength(3);
    const checkpoint = await postgres.query<{ is_complete: boolean; next_offset: number | null }>(
      "SELECT is_complete, next_offset FROM sync_checkpoints WHERE source_id = $1",
      [sourceId],
    );
    expect(checkpoint.rows).toEqual([{ is_complete: true, next_offset: null }]);
  } finally {
    await postgres.close();
  }
}, 120_000);

it("stops at the three-page run limit and resumes at the confirmed offset", async () => {
  const { postgres, db, sourceId } = await createDatabase();
  try {
    const request = vi.fn<typeof fetch>().mockImplementation(async (input) => {
      const url = input instanceof URL ? input : new URL(String(input));
      const offset = Number(url.searchParams.get("$offset"));
      return Response.json(offset < 5 ? [assignment(`limited-row-${offset}`)] : []);
    });
    const run = () => runMinviviendaHousingSyncPages(db, {
      sourceId,
      pageSize: 1,
      request,
      now,
    });

    await expect(run()).resolves.toMatchObject({
      pageCount: 3,
      completed: false,
      nextOffset: 3,
    });
    expect(await getSourceSyncResumeOffset(db, sourceId)).toBe(3);
    await expect(run()).resolves.toMatchObject({
      pageCount: 3,
      completed: true,
      nextOffset: null,
      pages: [
        { pageOffset: 3, recordCount: 1, nextOffset: 4 },
        { pageOffset: 4, recordCount: 1, nextOffset: 5 },
        { pageOffset: 5, recordCount: 0, nextOffset: null },
      ],
    });

    const offsets = request.mock.calls.map(([input]) => {
      const url = input instanceof URL ? input : new URL(String(input));
      return Number(url.searchParams.get("$offset"));
    });
    expect(offsets).toEqual([0, 1, 2, 3, 4, 5]);
    const records = await postgres.query<{ count: string }>(
      "SELECT count(*)::text AS count FROM minvivienda_assignment_records WHERE source_id = $1",
      [sourceId],
    );
    expect(records.rows).toEqual([{ count: "5" }]);
    const jobs = await postgres.query<{ status: string; count: string }>(
      "SELECT status, count(*)::text AS count FROM sync_jobs GROUP BY status",
    );
    expect(jobs.rows).toEqual([{ status: "completed", count: "1" }]);
  } finally {
    await postgres.close();
  }
}, 120_000);

it("replays an uncheckpointed page without duplicates and resumes at its confirmed offset", async () => {
  const { postgres, db, sourceId } = await createDatabase();
  try {
    await postgres.exec(`
      CREATE SEQUENCE fail_first_checkpoint_sequence START 1;
      CREATE FUNCTION fail_first_checkpoint_write() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF nextval('fail_first_checkpoint_sequence') = 1 THEN
          RAISE EXCEPTION 'injected checkpoint failure';
        END IF;
        RETURN NEW;
      END;
      $$;
      CREATE TRIGGER fail_first_checkpoint
      BEFORE INSERT OR UPDATE ON sync_checkpoints
      FOR EACH ROW EXECUTE FUNCTION fail_first_checkpoint_write();
    `);
    const request = vi.fn<typeof fetch>().mockImplementation(async (input) => {
      const url = input instanceof URL ? input : new URL(String(input));
      const offset = Number(url.searchParams.get("$offset"));
      return Response.json(offset < 2 ? [assignment(`soda-row-${offset}`)] : []);
    });
    const run = () => runMinviviendaHousingSyncPage(db, {
      sourceId,
      pageSize: 1,
      request,
      now,
    });

    await expect(run()).rejects.toThrow();
    expect(await getSourceSyncResumeOffset(db, sourceId)).toBe(0);
    await expect(run()).resolves.toMatchObject({ pageOffset: 0, checkpoint: "committed" });
    await expect(run()).resolves.toMatchObject({ pageOffset: 1, checkpoint: "committed" });
    await expect(run()).resolves.toMatchObject({ pageOffset: 2, checkpoint: "committed" });

    const records = await postgres.query<{ external_id: string }>(
      "SELECT external_id FROM minvivienda_assignment_records ORDER BY external_id",
    );
    expect(records.rows).toEqual([
      { external_id: "soda-row-0" },
      { external_id: "soda-row-1" },
    ]);
    const versions = await postgres.query<{ count: string }>(
      "SELECT count(*)::text AS count FROM source_record_versions WHERE source_id = $1",
      [sourceId],
    );
    expect(versions.rows).toEqual([{ count: "2" }]);
    const jobs = await postgres.query<{ status: string; count: string }>(
      "SELECT status, count(*)::text AS count FROM sync_jobs GROUP BY status ORDER BY status",
    );
    expect(jobs.rows).toEqual([
      { status: "completed", count: "1" },
      { status: "failed", count: "1" },
    ]);
    expect(request.mock.calls.map(([input]) => {
      const url = input instanceof URL ? input : new URL(String(input));
      return Number(url.searchParams.get("$offset"));
    })).toEqual([0, 0, 1, 2]);
    expect(await getSourceSyncResumeOffset(db, sourceId)).toBe(0);
  } finally {
    await postgres.close();
  }
}, 120_000);

it("does not advance a confirmed checkpoint when fetching the next page fails", async () => {
  const { postgres, db, sourceId } = await createDatabase();
  try {
    const request = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json([assignment("fetch-failure-row")]))
      .mockResolvedValue(new Response(null, {
        status: 503,
        headers: { "Retry-After": "0" },
      }));

    await expect(runMinviviendaHousingSyncPages(db, {
      sourceId,
      pageSize: 1,
      request,
      now,
    })).rejects.toThrow("HTTP 503");

    expect(await getSourceSyncResumeOffset(db, sourceId)).toBe(1);
    const checkpoint = await postgres.query<{
      last_page_offset: number;
      next_offset: number;
      is_complete: boolean;
    }>(
      "SELECT last_page_offset, next_offset, is_complete FROM sync_checkpoints WHERE source_id = $1",
      [sourceId],
    );
    expect(checkpoint.rows).toEqual([{
      last_page_offset: 0,
      next_offset: 1,
      is_complete: false,
    }]);
    const jobs = await postgres.query<{ status: string; error_code: string }>(
      "SELECT status, error_code FROM sync_jobs WHERE source_id = $1",
      [sourceId],
    );
    expect(jobs.rows).toEqual([{ status: "failed", error_code: "PAGE_FETCH_FAILED" }]);
  } finally {
    await postgres.close();
  }
}, 120_000);

it("does not advance the checkpoint when the MinVivienda page cannot be persisted", async () => {
  const { postgres, db, sourceId } = await createDatabase();
  try {
    await postgres.exec(`
      CREATE FUNCTION reject_minvivienda_insert() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        RAISE EXCEPTION 'injected persistence failure';
      END;
      $$;
      CREATE TRIGGER reject_minvivienda_record
      BEFORE INSERT ON minvivienda_assignment_records
      FOR EACH ROW EXECUTE FUNCTION reject_minvivienda_insert();
    `);
    const request = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json([assignment("soda-row-failure")]),
    );

    await expect(runMinviviendaHousingSyncPage(db, {
      sourceId,
      pageSize: 1,
      request,
      now,
    })).rejects.toThrow();

    expect(await getSourceSyncResumeOffset(db, sourceId)).toBe(0);
    const checkpointCount = await postgres.query<{ count: string }>(
      "SELECT count(*)::text AS count FROM sync_checkpoints WHERE source_id = $1",
      [sourceId],
    );
    const recordCount = await postgres.query<{ count: string }>(
      "SELECT count(*)::text AS count FROM minvivienda_assignment_records WHERE source_id = $1",
      [sourceId],
    );
    const jobs = await postgres.query<{ status: string; error_code: string }>(
      "SELECT status, error_code FROM sync_jobs WHERE source_id = $1",
      [sourceId],
    );
    expect(checkpointCount.rows).toEqual([{ count: "0" }]);
    expect(recordCount.rows).toEqual([{ count: "0" }]);
    expect(jobs.rows).toEqual([{ status: "failed", error_code: "PAGE_PERSIST_FAILED" }]);
  } finally {
    await postgres.close();
  }
}, 120_000);

it("versions new and changed historical assignments without creating benefit editions", async () => {
  const { postgres, db, sourceId } = await createDatabase();
  try {
    const first = {
      rowId: "soda-assignment-001",
      municipality: "POPAYÁN",
      municipalityCode: "19001",
      department: "CAUCA",
      departmentCode: "19",
      assignedYear: 2020,
      providerStatus: "Asignados",
      program: "MI CASA YA",
      households: 4,
      assignedValue: 87780300,
    };
    const at = (day: number) => new Date(`2026-12-${String(day).padStart(2, "0")}T22:00:00.000Z`);
    const upsert = (record: typeof first, day: number) =>
      upsertMinviviendaHousingAssignments(db, {
        sourceId,
        assignments: [record],
        verifiedAt: at(day),
      });

    await upsert(first, 1);
    await upsert(first, 2);
    const changed = { ...first, households: 5, assignedValue: 109725375 };
    await upsert(changed, 3);
    await upsert(changed, 4);

    const versions = await postgres.query<{
      change_type: string;
      snapshot: { assignedYear: number; households: number; assignedValue: number };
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
          municipality: "POPAYÁN",
          municipalityCode: "19001",
          department: "CAUCA",
          departmentCode: "19",
          assignedYear: 2020,
          providerStatus: "Asignados",
          program: "MI CASA YA",
          households: 4,
          assignedValue: 87780300,
        },
      },
      {
        change_type: "changed",
        snapshot: {
          municipality: "POPAYÁN",
          municipalityCode: "19001",
          department: "CAUCA",
          departmentCode: "19",
          assignedYear: 2020,
          providerStatus: "Asignados",
          program: "MI CASA YA",
          households: 5,
          assignedValue: 109725375,
        },
      },
    ]);
    const benefitRounds = await postgres.query<{ count: string }>(
      "SELECT count(*)::text AS count FROM program_rounds",
    );
    expect(benefitRounds.rows).toEqual([{ count: "0" }]);
  } finally {
    await postgres.close();
  }
}, 120_000);
