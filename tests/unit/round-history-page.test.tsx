import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import Page from "../../src/app/beneficios/[programa]/[edicion]/page";
import { connectDatabase } from "../../src/db";
import { findProgramRound } from "../../src/repositories/program-rounds";
import { listProgramRoundHistory } from "../../src/repositories/program-round-history";

vi.mock("../../src/db", () => ({ connectDatabase: vi.fn() }));
vi.mock("../../src/repositories/program-rounds", () => ({ findProgramRound: vi.fn() }));
vi.mock("../../src/repositories/program-round-history", () => ({ listProgramRoundHistory: vi.fn() }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

it("publishes version differences with the evidence link on the edition page", async () => {
  vi.stubEnv("DATABASE_URL", "test-database");
  vi.mocked(findProgramRound).mockResolvedValue({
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
    status: "closed",
  });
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
      verifiedAt: new Date("2026-11-19T15:00:00Z"),
      opensOn: "2026-11-13",
      opensAt: null,
      closesAt: new Date("2026-11-27T17:00:00Z"),
      closesOn: null,
      publishedOn: "2026-11-10",
      benefitType: "financing",
      sourceUrl: "https://example.org/evidence-second",
    },
  ]);

  const html = renderToStaticMarkup(await Page({
    params: Promise.resolve({ programa: "fondo-emprender-sena", edicion: "329-san-agustin-huila" }),
  }));
  expect(html).toContain("Historial público de cambios verificados");
  expect(html).toContain("Cierre:");
  expect(html).toContain("27 de noviembre de 2026");
  expect(html).toContain("https://example.org/evidence-first");
  expect(html).toContain("https://example.org/evidence-second");
  expect(connectDatabase).toHaveBeenCalledOnce();
});

it("shows an explicit empty history state without fabricating past changes", async () => {
  vi.stubEnv("DATABASE_URL", "test-database");
  vi.mocked(findProgramRound).mockResolvedValue({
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
    status: "closed",
  });
  vi.mocked(listProgramRoundHistory).mockResolvedValue([]);

  const html = renderToStaticMarkup(await Page({
    params: Promise.resolve({ programa: "fondo-emprender-sena", edicion: "329-san-agustin-huila" }),
  }));
  expect(html).toContain("Aún no hay versiones verificadas de esta edición.");
});
