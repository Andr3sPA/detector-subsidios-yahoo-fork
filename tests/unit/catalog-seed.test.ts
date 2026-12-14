import { expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { seedCatalog } from "../../src/repositories/catalog-seed";
import { icetexUndergrad2027Rounds } from "../../src/repositories/icetex-pilot";
import { countPublishedProgramRounds, listProgramRounds, selectProgramRound } from "../../src/repositories/program-rounds";
import { saveOfficialRound } from "../../src/repositories/official-round";
import { readDirectoryFilters } from "../../src/services/directory-filters";

it("reconcilia solo cuando se solicita y versiona los cambios del catálogo curado", async () => {
  const postgres = new PGlite();
  try {
    const db = drizzle(postgres);
    await migrate(db, { migrationsFolder: "drizzle" });
    const stem = icetexUndergrad2027Rounds.find(({ programId }) =>
      programId === "icetex-pregrado-talento-stem");
    if (!stem) throw new Error("Falta el snapshot de ICETEX Talento STEM.");

    await saveOfficialRound(db, new Date("2026-12-05T15:00:00Z"), {
      entitySlug: "icetex",
      entityName: "Instituto Colombiano de Crédito Educativo y Estudios Técnicos en el Exterior",
      entityUrl: "https://web.icetex.gov.co/",
      programId: stem.programId,
      programName: stem.programName,
      edition: stem.edition,
      sourceUrl: stem.sourceUrl,
      format: "html",
      startsOn: stem.startsOn,
      publishedOn: stem.publishedOn,
      closesAt: null,
      closesOn: "2026-11-19",
      benefitType: "financing",
      coverage: ["nacional"],
    });

    expect(await seedCatalog(db)).toMatchObject({ attempted: 26, existing: 1 });
    const publicationCheck = new Date("2026-12-13T17:00:00Z");
    expect(await selectProgramRound(db, "icetex-beca-ingles-india", "2027", publicationCheck))
      .toMatchObject([{ closesAt: null, closesOn: "2027-01-11" }]);
    expect(await selectProgramRound(db, "icetex-beca-analitica-india", "2027", publicationCheck))
      .toMatchObject([{ closesAt: new Date("2027-02-04T22:00:00Z"), closesOn: null }]);
    expect(await selectProgramRound(db, "icetex-descuentos-maestria-salford", "2027", publicationCheck))
      .toMatchObject([{ closesAt: new Date("2027-02-26T18:00:00Z") }]);
    expect(await selectProgramRound(db, "icetex-beca-gobierno-digital-singapur", "2027", publicationCheck))
      .toMatchObject([{ closesAt: new Date("2027-02-08T22:00:00Z") }]);
    expect(await selectProgramRound(db, "icetex-beca-maestria-nebrija", "2027-2028", publicationCheck))
      .toMatchObject([{ closesAt: new Date("2027-02-04T22:00:00Z") }]);
    expect(await selectProgramRound(db, "icetex-beca-maestria-uoc", "2026", publicationCheck))
      .toMatchObject([{ closesAt: new Date("2026-12-16T22:00:00Z") }]);
    expect(await selectProgramRound(db, "ant-campo-milagro-sucre", "2026", publicationCheck))
      .toMatchObject([{ closesOn: "2026-12-30" }]);
    const openFilters = readDirectoryFilters({ estado: "accepting" });
    expect(await listProgramRounds(db, new Date("2026-12-07T17:00:00Z"), openFilters)).toHaveLength(9);
    const asOf = new Date("2026-12-07T17:00:00Z");
    expect(await countPublishedProgramRounds(db, asOf)).toEqual({
      total: 17,
      open: 9,
      closingToday: 0,
      upcoming: 0,
      recentlyClosed: 4,
    });
    expect((await postgres.query<{ closes_on: string }>(`
      SELECT closes_on::text FROM program_rounds
      INNER JOIN programs ON programs.id = program_rounds.program_id
      WHERE programs.slug = $1 AND program_rounds.edition = $2
    `, [stem.programId, stem.edition])).rows).toEqual([{ closes_on: "2026-11-19" }]);

    expect(await seedCatalog(db, { reconcileExisting: true }))
      .toMatchObject({ attempted: 0, existing: 27, observations: 0 });
    expect(await listProgramRounds(db, new Date("2026-12-07T17:00:00Z"), openFilters)).toHaveLength(10);
    expect(await countPublishedProgramRounds(db, asOf)).toEqual({
      total: 17,
      open: 10,
      closingToday: 0,
      upcoming: 0,
      recentlyClosed: 3,
    });
    const recentlyClosed = await listProgramRounds(
      db,
      asOf,
      readDirectoryFilters({ estado: "recently_closed" }),
    );
    expect(recentlyClosed).toHaveLength(3);
    expect(recentlyClosed.every(({ status }) => status === "closed")).toBe(true);
    expect((await postgres.query<{ closes_on: string }>(`
      SELECT closes_on::text FROM program_rounds
      INNER JOIN programs ON programs.id = program_rounds.program_id
      WHERE programs.slug = $1 AND program_rounds.edition = $2
    `, [stem.programId, stem.edition])).rows).toEqual([{ closes_on: "2027-02-19" }]);

    const history = await postgres.query<{ closes_on: string }>(`
      SELECT versions.closes_on::text
      FROM program_round_versions versions
      INNER JOIN programs ON programs.id = versions.program_id
      WHERE programs.slug = $1 AND versions.edition = $2
      ORDER BY versions.id
    `, [stem.programId, stem.edition]);
    expect(history.rows).toEqual([{ closes_on: "2026-11-19" }, { closes_on: "2027-02-19" }]);
    await seedCatalog(db, { reconcileExisting: true });
    expect((await postgres.query(`
      SELECT versions.id
      FROM program_round_versions versions
      INNER JOIN programs ON programs.id = versions.program_id
      WHERE programs.slug = $1 AND versions.edition = $2
    `, [stem.programId, stem.edition])).rows).toHaveLength(2);
  } finally {
    await postgres.close();
  }
}, 60_000);
