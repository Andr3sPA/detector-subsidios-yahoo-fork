import { readFile, readdir } from "node:fs/promises";
import { expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import {
  beginSourceSync,
  commitSourceSyncPage,
  failSourceSync,
  getSourceSyncResumeOffset,
} from "../../src/repositories/source-sync";

it("resumes committed pages and makes replayed checkpoints idempotent in isolated PostgreSQL", async () => {
  const postgres = new PGlite();
  try {
    const migrations = (await readdir("drizzle"))
      .filter((name) => /^\d{4}_.+\.sql$/.test(name))
      .sort();
    for (const migration of migrations) {
      await postgres.exec(await readFile(`drizzle/${migration}`, "utf8"));
    }

    await postgres.exec(`
      INSERT INTO government_entities (name, slug, official_url)
      VALUES ('Entidad de prueba', 'entidad-sync-prueba', 'https://example.org/');
      INSERT INTO data_sources (entity_id, canonical_url, format)
      SELECT id, 'https://datos.gov.co/resource/test-dataset.json', 'api'
      FROM government_entities WHERE slug = 'entidad-sync-prueba';
    `);
    const source = await postgres.query<{ id: number }>(`
      SELECT id FROM data_sources
      WHERE canonical_url = 'https://datos.gov.co/resource/test-dataset.json'
    `);
    const sourceId = Number(source.rows[0]?.id);
    const db = drizzle(postgres);
    const firstJob = "10000000-0000-4000-8000-000000000001";
    const resumedJob = "10000000-0000-4000-8000-000000000002";
    const firstVerifiedAt = new Date("2026-12-01T20:00:00Z");

    expect(await getSourceSyncResumeOffset(db, sourceId)).toBe(0);
    await beginSourceSync(db, sourceId, firstVerifiedAt, firstJob);
    expect(await commitSourceSyncPage(db, {
      jobId: firstJob,
      sourceId,
      pageOffset: 0,
      nextOffset: 25,
      verifiedAt: firstVerifiedAt,
    })).toBe("committed");
    expect(await getSourceSyncResumeOffset(db, sourceId)).toBe(25);
    expect(await commitSourceSyncPage(db, {
      jobId: firstJob,
      sourceId,
      pageOffset: 0,
      nextOffset: 25,
      verifiedAt: firstVerifiedAt,
    })).toBe("duplicate");
    await expect(commitSourceSyncPage(db, {
      jobId: firstJob,
      sourceId,
      pageOffset: 50,
      nextOffset: 75,
      verifiedAt: firstVerifiedAt,
    })).rejects.toThrow("No se avanzó el checkpoint");
    expect(await getSourceSyncResumeOffset(db, sourceId)).toBe(25);
    await failSourceSync(db, {
      jobId: firstJob,
      sourceId,
      failedAt: new Date("2026-12-01T20:00:30Z"),
      errorCode: "HTTP_503",
    });
    expect(await getSourceSyncResumeOffset(db, sourceId)).toBe(25);

    await beginSourceSync(db, sourceId, new Date("2026-12-01T21:00:00Z"), resumedJob);
    expect(await commitSourceSyncPage(db, {
      jobId: resumedJob,
      sourceId,
      pageOffset: 25,
      nextOffset: null,
      verifiedAt: new Date("2026-12-01T21:00:00Z"),
    })).toBe("committed");
    expect(await getSourceSyncResumeOffset(db, sourceId)).toBe(0);
    expect(await commitSourceSyncPage(db, {
      jobId: resumedJob,
      sourceId,
      pageOffset: 25,
      nextOffset: null,
      verifiedAt: new Date("2026-12-01T21:00:00Z"),
    })).toBe("duplicate");

    const refreshedJob = "10000000-0000-4000-8000-000000000003";
    await beginSourceSync(db, sourceId, new Date("2026-12-01T21:30:00Z"), refreshedJob);
    expect(await commitSourceSyncPage(db, {
      jobId: refreshedJob,
      sourceId,
      pageOffset: 0,
      nextOffset: null,
      verifiedAt: new Date("2026-12-01T21:30:00Z"),
    })).toBe("committed");

    const failedJob = "10000000-0000-4000-8000-000000000004";
    await beginSourceSync(db, sourceId, new Date("2026-12-01T22:00:00Z"), failedJob);
    await failSourceSync(db, {
      jobId: failedJob,
      sourceId,
      failedAt: new Date("2026-12-01T22:01:00Z"),
      errorCode: "HTTP_503",
    });
    const failed = await postgres.query<{ status: string; error_code: string }>(
      "SELECT status, error_code FROM sync_jobs WHERE id = $1",
      [failedJob],
    );
    expect(failed.rows).toEqual([{ status: "failed", error_code: "HTTP_503" }]);
  } finally {
    await postgres.close();
  }
}, 120_000);
