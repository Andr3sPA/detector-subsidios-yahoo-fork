import { readFile, readdir } from "node:fs/promises";
import { expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { programRoundVersions } from "../../src/db/schema";
import { saveOfficialRound } from "../../src/repositories/official-round";

it("migrates an isolated PostgreSQL catalog and records only verified round changes", async () => {
  const postgres = new PGlite();
  try {
    const migrations = (await readdir("drizzle"))
      .filter((name) => /^\d{4}_.+\.sql$/.test(name))
      .sort();
    for (const migration of migrations) {
      await postgres.exec(await readFile(`drizzle/${migration}`, "utf8"));
    }

    const db = drizzle(postgres);
    const verifiedAt = new Date("2026-11-25T15:00:00Z");
    const round = {
      entitySlug: "entidad-prueba",
      entityName: "Entidad de prueba",
      entityUrl: "https://example.org",
      programId: "programa-prueba",
      programName: "Programa de prueba",
      edition: "2026-1",
      sourceUrl: "https://example.org/convocatoria",
      format: "html" as const,
      startsOn: "2026-11-20",
      opensAt: "2026-11-20T20:00:00Z",
      publishedOn: "2026-11-15",
      closesAt: "2026-12-01T22:00:00Z",
      closesOn: null,
      benefitType: "financing" as const,
    };

    await saveOfficialRound(db, verifiedAt, round);
    await saveOfficialRound(db, new Date("2026-11-26T15:00:00Z"), round);
    expect(await db.select().from(programRoundVersions)).toHaveLength(1);

    await saveOfficialRound(db, new Date("2026-11-27T15:00:00Z"), {
      ...round,
      closesAt: "2026-12-08T22:00:00Z",
    });
    const versions = await db.select().from(programRoundVersions);
    expect(versions).toHaveLength(2);
    expect(versions.map(({ closesAt }) => closesAt)).toEqual([
      new Date("2026-12-01T22:00:00Z"),
      new Date("2026-12-08T22:00:00Z"),
    ]);
    expect(versions.map(({ verifiedAt: timestamp }) => timestamp)).toEqual([
      verifiedAt,
      new Date("2026-11-27T15:00:00Z"),
    ]);
  } finally {
    await postgres.close();
  }
}, 30_000);
