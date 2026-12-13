import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import Page from "../../src/app/beneficios/[programa]/[edicion]/page";
import { connectDatabase } from "../../src/db";
import { selectProgramRound } from "../../src/repositories/program-rounds";
import { listProgramRoundCoverageHistory } from "../../src/repositories/program-round-coverage-history";
import { listProgramRoundFinancingHistory } from "../../src/repositories/program-round-financing-history";
import { listProgramRoundRequirementHistory } from "../../src/repositories/program-round-requirement-history";
import { listProgramRoundHistory } from "../../src/repositories/program-round-history";
import { listProgramRoundStatusObservations } from "../../src/repositories/program-round-status-observations";

vi.mock("../../src/db", () => ({ connectDatabase: vi.fn() }));
vi.mock("../../src/repositories/program-rounds", async (importOriginal) => ({
  ...await importOriginal(),
  selectProgramRound: vi.fn(),
}));
vi.mock("../../src/repositories/program-round-coverage-history", () => ({ listProgramRoundCoverageHistory: vi.fn() }));
vi.mock("../../src/repositories/program-round-financing-history", () => ({ listProgramRoundFinancingHistory: vi.fn() }));
vi.mock("../../src/repositories/program-round-requirement-history", () => ({ listProgramRoundRequirementHistory: vi.fn() }));
vi.mock("../../src/repositories/program-round-history", () => ({ listProgramRoundHistory: vi.fn() }));
vi.mock("../../src/repositories/program-round-status-observations", () => ({
  listProgramRoundStatusObservations: vi.fn(),
  programRoundStatusObservationsQuery: vi.fn(),
  parseProgramRoundStatusObservations: (rows: unknown) => rows,
}));

const batch = vi.fn((queries: PromiseLike<unknown>[]) => Promise.all(queries));
beforeEach(() => {
  batch.mockImplementation((queries) => Promise.all(queries));
  vi.mocked(connectDatabase).mockReturnValue({ batch, execute: listProgramRoundStatusObservations } as unknown as ReturnType<typeof connectDatabase>);
  vi.mocked(listProgramRoundStatusObservations).mockResolvedValue([]);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

it("returns a 404 for an unknown edition", async () => {
  vi.mocked(selectProgramRound).mockResolvedValue([]);

  await expect(Page({
    params: Promise.resolve({ programa: "desconocido", edicion: "desconocida" }),
  })).rejects.toMatchObject({ digest: "NEXT_HTTP_ERROR_FALLBACK;404" });
  expect(batch).toHaveBeenCalledOnce();
});

it("propagates database failures so the route returns a server error", async () => {
  batch.mockRejectedValueOnce(new Error("Database unavailable"));

  await expect(Page({
    params: Promise.resolve({ programa: "fondo-emprender-sena", edicion: "168-2026" }),
  })).rejects.toThrow("Database unavailable");
});

it("muestra la ficha base cuando faltan las tablas de historial", async () => {
  const missingTable = Object.assign(new Error("Undefined table"), { code: "42P01" });
  batch.mockRejectedValueOnce(missingTable).mockRejectedValueOnce(missingTable);
  vi.mocked(selectProgramRound).mockResolvedValue([{
    programSlug: "fondos-sapiencia-pregrados",
    programName: "Fondos Sapiencia",
    entityName: "Sapiencia",
    edition: "2027-1",
    opensOn: "2026-10-29",
    opensAt: null,
    closesAt: null,
    closesOn: "2026-11-19",
    publishedOn: "2026-10-29",
    benefitType: "forgivable_credit",
    sourceUrl: "https://example.org/current",
    lastVerifiedAt: null,
  }]);

  const html = renderToStaticMarkup(await Page({
    params: Promise.resolve({ programa: "fondos-sapiencia-pregrados", edicion: "2027-1" }),
  }));
  expect(html).toContain("Fondos Sapiencia");
  expect(html).toContain("Explorar convocatorias de educación");
  expect(html).toContain("El historial de cambios de esta convocatoria no está disponible");
  expect(html).not.toContain("Historial público de cambios verificados");
  expect(batch).toHaveBeenCalledTimes(2);
});

it("publishes version differences with the evidence link on the edition page", async () => {
  vi.stubEnv("DATABASE_URL", "test-database");
  vi.mocked(selectProgramRound).mockResolvedValue([{
    programSlug: "fondo-emprender-sena",
    programName: "Fondo Emprender",
    entityName: "SENA",
    edition: "329 · San Agustín, Huila",
    opensOn: "2026-11-13",
    opensAt: null,
    closesAt: new Date("2026-11-20T17:00:00Z"),
    closesOn: null,
    publishedOn: "2026-11-10",
    benefitType: "financing",
    sourceUrl: "https://example.org/current",
    lastVerifiedAt: null,
  }]);
  vi.mocked(listProgramRoundHistory).mockResolvedValue([
    {
      id: 1,
      verifiedAt: new Date("2026-11-18T15:00:00Z"),
      opensOn: "2026-11-13",
      opensAt: null,
      closesAt: new Date("2026-11-20T17:00:00Z"),
      closesOn: null,
      publishedOn: "2026-11-10",
      benefitType: "financing",
      sourceUrl: "https://example.org/evidence-first",
    },
    {
      id: 2,
      verifiedAt: new Date("2026-11-28T15:00:00Z"),
      opensOn: "2026-11-13",
      opensAt: null,
      closesAt: new Date("2026-11-27T17:00:00Z"),
      closesOn: null,
      publishedOn: "2026-11-10",
      benefitType: "financing",
      sourceUrl: "https://example.org/evidence-second",
    },
  ]);
  vi.mocked(listProgramRoundCoverageHistory).mockResolvedValue([
    {
      id: 1,
      verifiedAt: null,
      coverage: ["san-agustin"],
      sourceUrl: "https://example.org/coverage-first",
    },
    {
      id: 2,
      verifiedAt: new Date("2026-11-19T15:00:00Z"),
      coverage: ["huila"],
      sourceUrl: "https://example.org/coverage-second",
    },
  ]);
  vi.mocked(listProgramRoundFinancingHistory).mockResolvedValue([
    {
      id: 1,
      verifiedAt: null,
      financingText: "Presupuesto oficial de $711.750.000 COP.",
      sourceUrl: "https://example.org/financing-first",
    },
  ]);
  vi.mocked(listProgramRoundRequirementHistory).mockResolvedValue([
    {
      id: 1,
      verifiedAt: null,
      requirements: [{
        id: "formalizacion",
        question: "¿Está formalmente constituido tu negocio?",
        explanation: "La convocatoria exige acreditar formalización.",
      }],
      sourceUrl: "https://example.org/requirements-first",
    },
    {
      id: 2,
      verifiedAt: new Date("2026-11-20T15:00:00Z"),
      requirements: [{
        id: "formalizacion",
        question: "¿El negocio tiene matrícula vigente?",
        explanation: "La convocatoria exige acreditar formalización.",
      }],
      sourceUrl: "https://example.org/requirements-second",
    },
  ]);

  const html = renderToStaticMarkup(await Page({
    params: Promise.resolve({ programa: "fondo-emprender-sena", edicion: "329-san-agustin-huila" }),
  }));
  expect(html).toContain('href="/beneficios?tema=emprendimiento#resultados"');
  expect(html).toContain("Explorar convocatorias de emprendimiento");
  expect(html).toContain("Historial público de cambios verificados");
  expect(html).toContain("Cierre:");
  expect(html).toContain("27 de noviembre de 2026");
  expect(html).toContain("https://example.org/evidence-first");
  expect(html).toContain("https://example.org/evidence-second");
  expect(html).toContain("Transiciones de estado derivadas");
  expect(html).toContain("Inscripciones abiertas → Cerrada");
  expect(html).toContain("Evidencia oficial del estado anterior");
  expect(html).toContain("Evidencia oficial del estado actual");
  expect(html).toContain("Historial público de cobertura");
  expect(html).toContain("Cobertura añadida: Huila");
  expect(html).toContain("Cobertura retirada: San Agustín, Huila");
  expect(html).toContain("https://example.org/coverage-first");
  expect(html).toContain("https://example.org/coverage-second");
  expect(html).toContain("Historial de montos y financiación publicada");
  expect(html).toContain("Presupuesto oficial de $711.750.000 COP.");
  expect(html).toContain("https://example.org/financing-first");
  expect(html).toContain("Historial público de requisitos oficiales");
  expect(html).toContain("¿Está formalmente constituido tu negocio?");
  expect(html).toContain("Requisito actualizado: ¿Está formalmente constituido tu negocio? → ¿El negocio tiene matrícula vigente?");
  expect(html).toContain("https://example.org/requirements-first");
  expect(html).toContain("https://example.org/requirements-second");
  expect(connectDatabase).toHaveBeenCalledOnce();
  expect(batch).toHaveBeenCalledOnce();
  expect(batch.mock.calls[0][0]).toHaveLength(6);
});

it("shows an explicit empty history state without fabricating past changes", async () => {
  vi.stubEnv("DATABASE_URL", "test-database");
  vi.mocked(selectProgramRound).mockResolvedValue([{
    programSlug: "fondo-emprender-sena",
    programName: "Fondo Emprender",
    entityName: "SENA",
    edition: "329 · San Agustín, Huila",
    opensOn: "2026-11-13",
    opensAt: null,
    closesAt: new Date("2026-11-20T17:00:00Z"),
    closesOn: null,
    publishedOn: "2026-11-10",
    benefitType: "financing",
    sourceUrl: "https://example.org/current",
    lastVerifiedAt: null,
  }]);
  vi.mocked(listProgramRoundHistory).mockResolvedValue([]);
  vi.mocked(listProgramRoundCoverageHistory).mockResolvedValue([]);
  vi.mocked(listProgramRoundFinancingHistory).mockResolvedValue([]);
  vi.mocked(listProgramRoundRequirementHistory).mockResolvedValue([]);

  const html = renderToStaticMarkup(await Page({
    params: Promise.resolve({ programa: "fondo-emprender-sena", edicion: "329-san-agustin-huila" }),
  }));
  expect(html).toContain("Aún no hay versiones verificadas de esta edición.");
  expect(html).toContain("Aún no hay versiones de cobertura registradas.");
  expect(html).toContain("No hay montos ni recursos verificados versionados para esta edición.");
  expect(html).toContain("No hay requisitos oficiales versionados para esta edición.");
});

it("shows the official ICETEX status note without linking to an unavailable assistant", async () => {
  vi.stubEnv("DATABASE_URL", "test-database");
  vi.mocked(selectProgramRound).mockResolvedValue([{
    programSlug: "icetex-pregrado-talento-stem",
    programName: "Crédito educativo de pregrado · Plan Talento STEM",
    entityName: "ICETEX",
    edition: "2027-1",
    opensOn: "2026-11-03",
    opensAt: null,
    closesAt: null,
    closesOn: "2027-02-19",
    publishedOn: "2026-12-04",
    benefitType: "financing",
    sourceUrl: "https://web.icetex.gov.co/calendario-de-pregrado",
    lastVerifiedAt: new Date("2026-12-06T14:08:03Z"),
  }]);
  vi.mocked(listProgramRoundHistory).mockResolvedValue([]);
  vi.mocked(listProgramRoundCoverageHistory).mockResolvedValue([]);
  vi.mocked(listProgramRoundFinancingHistory).mockResolvedValue([]);
  vi.mocked(listProgramRoundRequirementHistory).mockResolvedValue([]);

  const html = renderToStaticMarkup(await Page({
    params: Promise.resolve({
      programa: "icetex-pregrado-talento-stem",
      edicion: "2027-1",
    }),
  }));
  expect(html).toContain("Historial de observaciones oficiales de estado");
  expect(html).toContain("Estado calculado según las fechas publicadas; no confirma que el formulario acepte solicitudes.");
  expect(html).toContain("Inscripción abierta según la fuente consultada el 7 de diciembre de 2026");
  expect(html).toContain("Inscripción abierta según la fuente consultada el 6 de diciembre de 2026");
  expect(html).toContain("La página del Plan Flexible informa convocatoria abierta");
  expect(html).toContain("https://web.icetex.gov.co/es/-/tu-pagas-el-30");
  expect(html).toContain("Ver evidencia oficial de esta observación");
  expect(html.indexOf("según la fuente consultada el 7 de diciembre"))
    .toBeLessThan(html.indexOf("según la fuente consultada el 6 de diciembre"));
  expect(html).toContain("Publicación o actualización oficial");
  expect(html).not.toContain("Revisar requisitos en el asistente");
});

it("keeps a date-derived closed label separate from a later official open observation", async () => {
  vi.stubEnv("DATABASE_URL", "test-database");
  vi.mocked(selectProgramRound).mockResolvedValue([{
    programSlug: "icetex-pregrado-talento-stem",
    programName: "Crédito educativo de pregrado · Plan Talento STEM",
    entityName: "ICETEX",
    edition: "2027-1",
    opensOn: "2026-11-03",
    opensAt: null,
    closesAt: null,
    closesOn: "2026-12-06",
    publishedOn: "2026-12-04",
    benefitType: "financing",
    sourceUrl: "https://web.icetex.gov.co/calendario-de-pregrado",
    lastVerifiedAt: null,
  }]);
  vi.mocked(listProgramRoundHistory).mockResolvedValue([]);
  vi.mocked(listProgramRoundCoverageHistory).mockResolvedValue([]);
  vi.mocked(listProgramRoundFinancingHistory).mockResolvedValue([]);
  vi.mocked(listProgramRoundRequirementHistory).mockResolvedValue([]);

  const html = renderToStaticMarkup(await Page({
    params: Promise.resolve({
      programa: "icetex-pregrado-talento-stem",
      edicion: "2027-1",
    }),
  }));
  expect(html).toContain('data-state="closed"');
  expect(html).toContain(">Cerrada</span>");
  expect(html).toContain("Estado calculado según las fechas publicadas");
  expect(html).toContain("Inscripción abierta según la fuente consultada el 7 de diciembre de 2026");
  expect(html).toContain("Inscripción abierta según la fuente consultada el 6 de diciembre de 2026");
});

it("keeps other histories available when only migration 0017 is missing", async () => {
  vi.stubEnv("DATABASE_URL", "test-database");
  vi.mocked(selectProgramRound).mockResolvedValue([{
    programSlug: "icetex-pregrado-talento-stem",
    programName: "Crédito educativo de pregrado · Plan Talento STEM",
    entityName: "ICETEX",
    edition: "2027-1",
    opensOn: "2026-11-03",
    opensAt: null,
    closesAt: null,
    closesOn: "2027-02-19",
    publishedOn: "2026-12-04",
    benefitType: "financing",
    sourceUrl: "https://web.icetex.gov.co/calendario-de-pregrado",
    lastVerifiedAt: null,
  }]);
  vi.mocked(listProgramRoundHistory).mockResolvedValue([]);
  vi.mocked(listProgramRoundCoverageHistory).mockResolvedValue([]);
  vi.mocked(listProgramRoundFinancingHistory).mockResolvedValue([]);
  vi.mocked(listProgramRoundRequirementHistory).mockResolvedValue([]);
  vi.mocked(listProgramRoundStatusObservations).mockRejectedValue(
    Object.assign(new Error("Undefined table"), { code: "42P01" }),
  );

  const html = renderToStaticMarkup(await Page({
    params: Promise.resolve({
      programa: "icetex-pregrado-talento-stem",
      edicion: "2027-1",
    }),
  }));
  expect(html).toContain("Historial público de cambios verificados");
  expect(html).toContain("Historial de observaciones oficiales de estado");
  expect(html).toContain("Inscripción abierta según la fuente consultada el 7 de diciembre de 2026");
  expect(html).not.toContain("El historial de cambios de esta convocatoria no está disponible");
});

it("adds persisted observations to the dated manual history without duplicating seeded snapshots", async () => {
  vi.stubEnv("DATABASE_URL", "test-database");
  vi.mocked(selectProgramRound).mockResolvedValue([{
    programSlug: "icetex-pregrado-talento-stem",
    programName: "Crédito educativo de pregrado · Plan Talento STEM",
    entityName: "ICETEX",
    edition: "2027-1",
    opensOn: "2026-11-03",
    opensAt: null,
    closesAt: null,
    closesOn: "2027-02-19",
    publishedOn: "2026-12-04",
    benefitType: "financing",
    sourceUrl: "https://web.icetex.gov.co/calendario-de-pregrado",
    lastVerifiedAt: null,
  }]);
  vi.mocked(listProgramRoundHistory).mockResolvedValue([]);
  vi.mocked(listProgramRoundCoverageHistory).mockResolvedValue([]);
  vi.mocked(listProgramRoundFinancingHistory).mockResolvedValue([]);
  vi.mocked(listProgramRoundRequirementHistory).mockResolvedValue([]);
  vi.mocked(listProgramRoundStatusObservations).mockResolvedValue([
    {
      observedOn: "2026-12-07",
      status: "open",
      note: "La página del Plan Flexible informa convocatoria abierta para estas líneas y advierte que los formularios pueden cerrar antes por disponibilidad de recursos.",
      sourceUrl: "https://web.icetex.gov.co/es/-/tu-pagas-el-30",
    },
    {
      observedOn: "2026-12-08",
      status: "unavailable",
      note: "Observación persistida por el fixture de prueba.",
      sourceUrl: "https://web.icetex.gov.co/es/-/tu-pagas-el-30",
    },
  ]);

  const html = renderToStaticMarkup(await Page({
    params: Promise.resolve({
      programa: "icetex-pregrado-talento-stem",
      edicion: "2027-1",
    }),
  }));

  expect(html).toContain("No disponible según la fuente consultada el 8 de diciembre de 2026");
  expect(html.match(/Inscripción abierta según la fuente consultada el 7 de diciembre de 2026/g)).toHaveLength(1);
  expect(html).toContain("Observación persistida por el fixture de prueba.");
});
