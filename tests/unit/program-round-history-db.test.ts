import { readFile, readdir } from "node:fs/promises";
import { expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import {
  programRoundCoverageVersions,
  programRoundFinancingVersions,
  programRoundRequirementVersions,
  programRoundVersions,
} from "../../src/db/schema";
import { saveOfficialRound } from "../../src/repositories/official-round";

it("migrates an isolated PostgreSQL catalog and records only verified round changes", async () => {
  const postgres = new PGlite();
  try {
    const migrations = (await readdir("drizzle"))
      .filter((name) => /^\d{4}_.+\.sql$/.test(name))
      .sort();
    for (const migration of migrations) {
      if (migration === "0008_round_coverage_history.sql") {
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
      }
      await postgres.exec(await readFile(`drizzle/${migration}`, "utf8"));
    }

    const db = drizzle(postgres);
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
    expect(await db.select().from(programRoundVersions)).toHaveLength(1);
    expect(await db.select().from(programRoundCoverageVersions)).toHaveLength(2);
    expect((await db.select().from(programRoundFinancingVersions)).filter(({ edition }) => edition === "2026-1")).toHaveLength(1);
    expect((await db.select().from(programRoundRequirementVersions)).filter(({ edition }) => edition === "2026-1")).toHaveLength(1);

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
  } finally {
    await postgres.close();
  }
}, 30_000);
