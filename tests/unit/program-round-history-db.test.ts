import { copyFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import journal from "../../drizzle/meta/_journal.json";
import {
  programRoundCoverageVersions,
  programRoundFinancingVersions,
  programRoundRequirementVersions,
  programRoundStatusObservations,
  programRoundVersions,
  sourceMonitorReviews,
  sourceMonitorState,
} from "../../src/db/schema";
import { saveOfficialRound } from "../../src/repositories/official-round";
import { saveIcetexUndergrad2027Rounds } from "../../src/repositories/icetex-pilot";
import { saveProsperidadTelasRound } from "../../src/repositories/prosperidad-pilot";
import {
  listProgramRoundStatusObservations,
  seedOfficialStatusObservations,
} from "../../src/repositories/program-round-status-observations";
import { recordSourceMonitorReview } from "../../src/repositories/source-monitor";
import { sourceMonitorTargets } from "../../src/services/source-monitor";
import { checkRoundHistory } from "../../scripts/round-history-check";

it("upgrades a catalog at migration 0006 and records only verified round changes", async () => {
  const tempRoot = resolve(tmpdir());
  const baselineFolder = await mkdtemp(join(tempRoot, "subsidios-migrations-"));
  const postgres = new PGlite();
  try {
    const db = drizzle(postgres);
    const baselineEntries = journal.entries.filter(({ idx }) => idx <= 6);
    await mkdir(join(baselineFolder, "meta"));
    await writeFile(join(baselineFolder, "meta", "_journal.json"), JSON.stringify({ ...journal, entries: baselineEntries }));
    for (const { tag } of baselineEntries) {
      await copyFile(join("drizzle", `${tag}.sql`), join(baselineFolder, `${tag}.sql`));
    }
    await migrate(db, { migrationsFolder: baselineFolder });

    await postgres.exec(`
          INSERT INTO government_entities (name, slug, official_url)
          VALUES ('SENA', 'sena', 'https://www.sena.gov.co/');
          INSERT INTO data_sources (entity_id, canonical_url, format)
          SELECT id, 'https://www.fondoemprender.com/SitePages/FondoEmprenderConv1682026.aspx', 'html'
          FROM government_entities WHERE slug = 'sena';
          INSERT INTO programs (entity_id, slug, name)
          SELECT id, 'fondo-emprender-sena', 'Fondo Emprender'
          FROM government_entities WHERE slug = 'sena';
          INSERT INTO program_rounds (program_id, edition, source_id, opens_on, closes_on, published_on, benefit_type)
          SELECT programs.id, '168 · Volver a Crecer', data_sources.id,
            '2026-10-27', '2026-12-30', '2026-10-27', 'financing'::program_benefit_type
          FROM programs CROSS JOIN data_sources
          WHERE programs.slug = 'fondo-emprender-sena'
            AND data_sources.canonical_url = 'https://www.fondoemprender.com/SitePages/FondoEmprenderConv1682026.aspx';
    `);

    await migrate(db, { migrationsFolder: "drizzle" });
    await migrate(db, { migrationsFolder: "drizzle" });
    const registry = await postgres.query("SELECT count(*)::int AS count FROM drizzle.__drizzle_migrations");
    expect(registry.rows).toEqual([{ count: journal.entries.length }]);
    const baselineVersions = await db.select().from(programRoundVersions);
    expect(baselineVersions).toHaveLength(1);
    expect(baselineVersions[0]).toMatchObject({
      edition: "168 · Volver a Crecer",
      verifiedAt: null,
      closesOn: "2026-12-30",
    });
    const coverageBaseline = await db.select().from(programRoundCoverageVersions);
    expect(coverageBaseline).toHaveLength(1);
    expect(coverageBaseline[0]).toMatchObject({
      edition: "168 · Volver a Crecer",
      verifiedAt: null,
      coverage: ["caldas", "choco", "quindio", "risaralda", "tolima", "valle-del-cauca"],
    });
    const requirementBaseline = await db.select().from(programRoundRequirementVersions);
    expect(requirementBaseline).toHaveLength(1);
    expect(requirementBaseline[0]).toMatchObject({
      edition: "168 · Volver a Crecer",
      verifiedAt: null,
      requirements: [
        {
          id: "territorio-negocio",
          question: "¿Está tu negocio en Caldas, Chocó, Quindío, Risaralda, Tolima o Valle del Cauca?",
        },
        { id: "formalizacion", question: "¿Está formalmente constituido tu negocio?" },
        {
          id: "afectacion",
          question: "¿Puedes acreditar que tu negocio se vio afectado por el terremoto del 10 de agosto de 2026 o por incendios forestales?",
        },
      ],
    });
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
      coverage: ["medellin"] as const,
      financingText: "Presupuesto oficial de $711.750.000 COP.",
      requirements: [{
        id: "formalizacion",
        question: "¿Está formalmente constituido tu negocio?",
        explanation: "La convocatoria exige acreditar formalización.",
      }],
    };

    await saveOfficialRound(db, verifiedAt, round);
    await saveOfficialRound(db, new Date("2026-11-26T15:00:00Z"), round);
    expect(await db.select().from(programRoundVersions)).toHaveLength(2);
    expect(await db.select().from(programRoundCoverageVersions)).toHaveLength(2);
    expect((await db.select().from(programRoundFinancingVersions)).filter(({ edition }) => edition === "2026-1")).toHaveLength(1);
    expect((await db.select().from(programRoundRequirementVersions)).filter(({ edition }) => edition === "2026-1")).toHaveLength(1);

    await saveOfficialRound(db, new Date("2026-11-27T15:00:00Z"), {
      ...round,
      closesAt: "2026-12-08T22:00:00Z",
    });
    const versions = (await db.select().from(programRoundVersions)).filter(({ edition }) => edition === "2026-1");
    expect(versions).toHaveLength(2);
    expect(versions.map(({ closesAt }) => closesAt)).toEqual([
      new Date("2026-12-01T22:00:00Z"),
      new Date("2026-12-08T22:00:00Z"),
    ]);
    expect(versions.map(({ verifiedAt: timestamp }) => timestamp)).toEqual([
      verifiedAt,
      new Date("2026-11-27T15:00:00Z"),
    ]);
    await saveOfficialRound(db, new Date("2026-11-28T15:00:00Z"), {
      ...round,
      coverage: ["bogota"],
      financingText: "Presupuesto oficial actualizado de $800.000.000 COP.",
      requirements: [{
        id: "formalizacion",
        question: "¿Está formalmente constituido tu negocio?",
        explanation: "La convocatoria exige acreditar formalización.",
      }],
    });
    await saveOfficialRound(db, new Date("2026-11-29T15:00:00Z"), {
      ...round,
      coverage: ["bogota"],
      financingText: "Presupuesto oficial actualizado de $800.000.000 COP.",
      requirements: [{
        id: "formalizacion",
        question: "¿Está formalmente constituido tu negocio?",
        explanation: "La convocatoria exige acreditar formalización.",
      }],
    });
    const coverageVersions = await db.select().from(programRoundCoverageVersions);
    expect(coverageVersions.filter(({ edition }) => edition === "2026-1")).toHaveLength(2);
    expect(coverageVersions.filter(({ edition }) => edition === "2026-1").map(({ coverage, verifiedAt }) => ({
      coverage,
      verifiedAt,
    }))).toEqual([
      { coverage: ["medellin"], verifiedAt },
      { coverage: ["bogota"], verifiedAt: new Date("2026-11-28T15:00:00Z") },
    ]);
    await saveOfficialRound(db, new Date("2026-11-30T15:00:00Z"), {
      ...round,
      coverage: ["bogota"],
      financingText: "Presupuesto oficial actualizado de $800.000.000 COP.",
    });
    const financingVersions = await db.select().from(programRoundFinancingVersions);
    expect(financingVersions.filter(({ edition }) => edition === "2026-1").map(({ financingText }) => financingText)).toEqual([
      "Presupuesto oficial de $711.750.000 COP.",
      "Presupuesto oficial actualizado de $800.000.000 COP.",
    ]);
    await saveOfficialRound(db, new Date("2026-12-01T15:00:00Z"), {
      ...round,
      requirements: [
        {
          id: "formalizacion",
          question: "¿El negocio tiene matrícula vigente?",
          explanation: "La convocatoria exige acreditar formalización.",
        },
        {
          id: "territorio",
          question: "¿Está ubicado en el territorio habilitado?",
          explanation: "La convocatoria se limita a los territorios señalados.",
        },
      ],
    });
    const requirementVersions = await db.select().from(programRoundRequirementVersions);
    expect(requirementVersions.filter(({ edition }) => edition === "2026-1")).toHaveLength(2);
    expect(requirementVersions.filter(({ edition }) => edition === "2026-1").map(({ requirements }) => requirements)).toEqual([
      [{
        id: "formalizacion",
        question: "¿Está formalmente constituido tu negocio?",
        explanation: "La convocatoria exige acreditar formalización.",
      }],
      [
        {
          id: "formalizacion",
          question: "¿El negocio tiene matrícula vigente?",
          explanation: "La convocatoria exige acreditar formalización.",
        },
        {
          id: "territorio",
          question: "¿Está ubicado en el territorio habilitado?",
          explanation: "La convocatoria se limita a los territorios señalados.",
        },
      ],
    ]);
    await expect(saveOfficialRound(db, verifiedAt, {
      ...round,
      coverage: ["bogota", "bogota"],
    })).rejects.toThrow("La cobertura debe contener territorios únicos.");

    await saveIcetexUndergrad2027Rounds(db, new Date("2026-12-06T09:08:03-05:00"), "insert");
    const icetexRounds = await postgres.query<{
      slug: string;
      edition: string;
      opens_on: string;
      closes_on: string;
    }>(`
      SELECT programs.slug, program_rounds.edition, program_rounds.opens_on::text, program_rounds.closes_on::text
      FROM program_rounds
      INNER JOIN programs ON programs.id = program_rounds.program_id
      WHERE programs.slug LIKE 'icetex-pregrado-%'
      ORDER BY programs.slug
    `);
    expect(icetexRounds.rows).toHaveLength(6);
    expect(icetexRounds.rows).toContainEqual({
      slug: "icetex-pregrado-formacion-medicina",
      edition: "2027-1",
      opens_on: "2026-11-03",
      closes_on: "2026-11-20",
    });
    expect(icetexRounds.rows.filter(({ closes_on }) => closes_on === "2027-02-19")).toHaveLength(5);

    await saveProsperidadTelasRound(db, new Date("2026-12-07T14:46:17Z"), "insert");
    const textilesRound = await postgres.query<{
      edition: string;
      opens_on: string;
      closes_on: string;
      canonical_url: string;
    }>(`
      SELECT rounds.edition, rounds.opens_on::text, rounds.closes_on::text, sources.canonical_url
      FROM program_rounds rounds
      INNER JOIN programs ON programs.id = rounds.program_id
      INNER JOIN data_sources sources ON sources.id = rounds.source_id
      WHERE programs.slug = 'prosperidad-social-entrega-telas'
    `);
    expect(textilesRound.rows).toEqual([{
      edition: "2025 · Entrega de telas",
      opens_on: "2025-06-06",
      closes_on: "2025-06-20",
      canonical_url: "https://prosperidadsocial.gov.co/Noticias/prosperidad-social-abre-convocatoria-para-que-organizaciones-de-la-economia-popular-reciban-telas-como-insumos-productivos/",
    }]);
    expect((await db.select().from(programRoundRequirementVersions))
      .filter(({ edition }) => edition === "2025 · Entrega de telas"))
      .toHaveLength(1);

    expect(await seedOfficialStatusObservations(db)).toBe(13);
    const persistedObservations = await db.select().from(programRoundStatusObservations);
    expect(persistedObservations).toHaveLength(13);
    expect(persistedObservations.every(({ recordedAt, sourceUrl }) =>
      recordedAt instanceof Date && sourceUrl.startsWith("https://"))).toBe(true);
    expect(await seedOfficialStatusObservations(db)).toBe(0);
    expect(await db.select().from(programRoundStatusObservations)).toHaveLength(13);
    const icetexHistory = await listProgramRoundStatusObservations(
      db,
      "icetex-pregrado-talento-stem",
      "2027-1",
    );
    expect(icetexHistory.map(({ observedOn, status }) => ({ observedOn, status }))).toEqual([
      { observedOn: "2026-12-07", status: "open" },
      { observedOn: "2026-12-06", status: "open" },
    ]);

    const [approvedTarget, followUpTarget] = sourceMonitorTargets;
    await db.insert(sourceMonitorState).values([
      {
        sourceKey: approvedTarget.sourceKey,
        canonicalUrl: approvedTarget.canonicalUrl,
        httpStatus: 200,
        observedAt: new Date("2026-12-07T17:00:00Z"),
        contentHash: "a".repeat(64),
        needsReview: true,
        lastChangeAt: new Date("2026-12-07T16:00:00Z"),
      },
      {
        sourceKey: followUpTarget.sourceKey,
        canonicalUrl: followUpTarget.canonicalUrl,
        httpStatus: 200,
        observedAt: new Date("2026-12-07T17:00:00Z"),
        contentHash: "b".repeat(64),
        needsReview: true,
        lastChangeAt: new Date("2026-12-07T16:00:00Z"),
      },
    ]);

    const noChangeReview = {
      sourceKey: approvedTarget.sourceKey,
      decision: "no_catalog_change",
      note: "Metadatos verificados; no requieren cambios en el catálogo.",
      reviewedBy: "siuuAndres",
      workflowRunId: "2000000001",
    };
    expect(await recordSourceMonitorReview(db, noChangeReview)).toMatchObject({
      sourceKey: approvedTarget.sourceKey,
      decision: "no_catalog_change",
      alreadyRecorded: false,
    });
    expect(await recordSourceMonitorReview(db, noChangeReview)).toMatchObject({
      alreadyRecorded: true,
    });
    const savedReviews = await db.select().from(sourceMonitorReviews);
    expect(savedReviews).toHaveLength(1);
    expect(savedReviews[0]).toMatchObject({
      sourceKey: approvedTarget.sourceKey,
      decision: "no_catalog_change",
      note: noChangeReview.note,
      reviewedBy: "siuuAndres",
      workflowRunId: noChangeReview.workflowRunId,
    });
    expect(savedReviews[0].reviewedAt).toBeInstanceOf(Date);
    expect((await db.select().from(sourceMonitorState))
      .find(({ sourceKey }) => sourceKey === approvedTarget.sourceKey)?.needsReview).toBe(false);
    await expect(recordSourceMonitorReview(db, {
      ...noChangeReview,
      workflowRunId: "2000000003",
    })).rejects.toThrow("No existe una señal pendiente para registrar esta revisión.");

    expect(await recordSourceMonitorReview(db, {
      sourceKey: followUpTarget.sourceKey,
      decision: "follow_up_required",
      note: "La fuente requiere una segunda revisión humana.",
      reviewedBy: "siuuAndres",
      workflowRunId: "2000000002",
    })).toMatchObject({
      sourceKey: followUpTarget.sourceKey,
      decision: "follow_up_required",
      alreadyRecorded: false,
    });
    expect((await db.select().from(sourceMonitorState))
      .find(({ sourceKey }) => sourceKey === followUpTarget.sourceKey)?.needsReview).toBe(true);
    expect(await db.select().from(sourceMonitorReviews)).toHaveLength(2);

    const previousExitCode = process.exitCode;
    try {
      process.exitCode = undefined;
      await checkRoundHistory(false, (query) => db.execute(query));
      expect(process.exitCode).toBeUndefined();
    } finally {
      process.exitCode = previousExitCode;
    }

    await postgres.exec("DROP TABLE source_monitor_reviews");
    const missingTablePreviousExitCode = process.exitCode;
    try {
      process.exitCode = undefined;
      await checkRoundHistory(false, (query) => db.execute(query));
      expect(process.exitCode).toBe(1);
    } finally {
      process.exitCode = missingTablePreviousExitCode;
    }
  } finally {
    await postgres.close();
    if (dirname(resolve(baselineFolder)) === tempRoot) await rm(baselineFolder, { recursive: true });
  }
}, 60_000);
