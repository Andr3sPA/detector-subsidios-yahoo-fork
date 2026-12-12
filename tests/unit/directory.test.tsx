import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import Page from "../../src/app/beneficios/page";
import { connectDatabase } from "../../src/db";
import { countPublishedProgramRounds, listProgramRounds } from "../../src/repositories/program-rounds";
import { loadDirectory } from "../../src/services/directory";

vi.mock("../../src/db", () => ({ connectDatabase: vi.fn() }));
vi.mock("next/cache", () => ({ unstable_cache: (query: unknown) => query }));
vi.mock("../../src/repositories/program-rounds", async (importOriginal) => ({
  ...await importOriginal<typeof import("../../src/repositories/program-rounds")>(),
  countPublishedProgramRounds: vi.fn(),
  listProgramRounds: vi.fn(),
}));

beforeEach(() => {
  vi.mocked(countPublishedProgramRounds).mockResolvedValue({
    total: 0,
    open: 0,
    closingToday: 0,
    upcoming: 0,
    recentlyClosed: 0,
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
  vi.resetAllMocks();
});

it("muestra el estado vacío con la base sin configurar o sin ediciones", async () => {
  vi.stubEnv("DATABASE_URL", " ");
  expect(renderToStaticMarkup(await Page())).toContain("Aún no hay programas verificados");
  expect(connectDatabase).not.toHaveBeenCalled();

  vi.stubEnv("DATABASE_URL", "prueba");
  vi.mocked(listProgramRounds).mockResolvedValue([]);
  expect(renderToStaticMarkup(await Page())).toContain("Aún no hay programas verificados");
  expect(connectDatabase).toHaveBeenCalledTimes(2);
});

it("explica un rango invertido sin consultar la base ni mostrar paginación", async () => {
  vi.stubEnv("DATABASE_URL", "prueba");
  const html = renderToStaticMarkup(await Page({
    searchParams: Promise.resolve({ fecha_desde: "2026-12-01", fecha_hasta: "2026-11-30", pagina: "2" }),
  }));
  expect(html).toContain("La fecha «Desde» debe ser anterior o igual a «Hasta»");
  expect(html).toContain('aria-invalid="true" aria-describedby="rango-invalido"');
  expect(html).not.toContain("Páginas del directorio");
  expect(connectDatabase).not.toHaveBeenCalled();
});

it("inicia la lista filtrada mientras el conteo general sigue pendiente", async () => {
  vi.stubEnv("DATABASE_URL", "prueba");
  const counts = { total: 1, open: 1, closingToday: 0, upcoming: 0, recentlyClosed: 0 };
  let resolveCounts!: (value: typeof counts) => void;
  const pendingCounts = new Promise<typeof counts>((resolve) => { resolveCounts = resolve; });
  vi.mocked(countPublishedProgramRounds).mockReturnValue(pendingCounts);
  vi.mocked(listProgramRounds).mockResolvedValue([]);
  const filters = { query: "vivienda" };
  const asOf = new Date("2026-12-12T17:00:00Z");

  const directory = loadDirectory(filters, asOf);
  try {
    expect(listProgramRounds).toHaveBeenCalledWith(undefined, asOf, filters);
  } finally {
    resolveCounts(counts);
  }
  await expect(directory).resolves.toEqual({ kind: "empty", counts });
});

it("marca explícitamente los datos opcionales que no están publicados", async () => {
  vi.stubEnv("DATABASE_URL", "prueba");
  vi.mocked(listProgramRounds).mockResolvedValue([{
    programSlug: "programa-sin-datos",
    programName: "Programa sin datos",
    entityName: "Entidad de prueba",
    edition: "2027-1",
    opensOn: "2026-10-29",
    opensAt: null,
    publishedOn: "2026-10-29",
    benefitType: null,
    closesAt: null,
    closesOn: null,
    sourceUrl: "https://example.org/convocatoria",
    status: "open",
    lastVerifiedAt: null,
  }]);
  const html = renderToStaticMarkup(await Page());
  expect(html).toContain("Tipo de beneficio no publicado");
  expect(html).toContain("Mostrando 1 convocatoria en esta página.");
  expect(html.match(/href="\/beneficios\/programa-sin-datos\/2027-1"/g)).toHaveLength(1);
  expect(html).toContain('href="https://example.org/convocatoria"');
  expect(html).toContain("Cierre ");
  expect(html).toContain("No publicada");
});

it("calcula el cierre a la hora oficial sobre la primera página y muestra la evidencia", async () => {
  vi.stubEnv("DATABASE_URL", "prueba");
  vi.mocked(listProgramRounds).mockResolvedValue([{
    programSlug: "programa-de-prueba",
    programName: "Programa de prueba",
    entityName: "Entidad de prueba",
    edition: "2027-1",
    opensOn: "2026-10-29",
    opensAt: new Date("2026-10-29T20:00:00Z"),
    publishedOn: "2026-10-29",
    benefitType: "forgivable_credit",
    closesAt: new Date("2026-11-19T17:00:00Z"),
    closesOn: null,
    sourceUrl: "https://example.org/convocatoria",
    status: "open",
    lastVerifiedAt: new Date("2026-11-18T17:00:00Z"),
  }]);
  vi.setSystemTime(new Date("2026-11-19T16:59:59Z"));
  expect(renderToStaticMarkup(await Page())).toContain("Inscripciones abiertas");
  vi.setSystemTime(new Date("2026-11-19T17:00:00Z"));
  const html = renderToStaticMarkup(await Page());
  expect(html).toContain("Cerrada");
  expect(html).toContain("Última verificación");
  expect(html).toMatch(/29 de octubre de 2026(?:,| a las) (?:15|3):00/);
  expect(html).toContain("Crédito condonable");
  expect(html).toContain("https://example.org/convocatoria");
  expect(html).toContain("2027-1");
});

it("muestra la observación manual más reciente sin sustituir el estado calculado", async () => {
  vi.stubEnv("DATABASE_URL", "prueba");
  vi.mocked(listProgramRounds).mockResolvedValue([{
    programSlug: "icetex-pregrado-talento-stem",
    programName: "Crédito educativo de pregrado",
    entityName: "ICETEX",
    edition: "2027-1",
    opensOn: "2026-11-03",
    opensAt: null,
    publishedOn: "2026-12-04",
    benefitType: "financing",
    closesAt: null,
    closesOn: "2026-12-06",
    sourceUrl: "https://web.icetex.gov.co/calendario-de-pregrado",
    status: "closed",
    lastVerifiedAt: null,
  }]);

  const html = renderToStaticMarkup(await Page());

  expect(html).toContain('data-state="closed"');
  expect(html).toContain("Cerrada");
  expect(html).toContain("Observación oficial registrada:");
  expect(html).toContain("Inscripción abierta según consulta del 7 de diciembre de 2026.");
  expect(html).toContain("no confirma que el formulario siga operando ni reemplaza el estado calculado por fechas");
  expect(html).toContain('href="https://web.icetex.gov.co/es/-/tu-pagas-el-30"');
  expect(html).not.toContain("Inscripción abierta según consulta del 6 de diciembre de 2026.");
});

it("distingue una falla de lectura y omite detalles internos", async () => {
  vi.stubEnv("DATABASE_URL", "prueba");
  vi.mocked(listProgramRounds).mockRejectedValue(new Error("detalle-privado-de-prueba"));
  const html = renderToStaticMarkup(await Page());
  expect(html).toContain("El directorio no está disponible");
  expect(html).not.toContain("detalle-privado-de-prueba");
});

it("envía búsqueda y estado al repositorio y distingue una búsqueda sin coincidencias", async () => {
  vi.stubEnv("DATABASE_URL", "prueba");
  vi.mocked(listProgramRounds).mockResolvedValue([]);
  const html = renderToStaticMarkup(await Page({
    searchParams: Promise.resolve({ q: "  SENA  ", estado: "closed" }),
  }));
  expect(listProgramRounds).toHaveBeenCalledWith(undefined, expect.any(Date), { query: "SENA", status: "closed" });
  expect(html).toContain("Programa, entidad, edición o población");
  expect(html).toContain("No hay resultados para estos filtros.");
  expect(html).toContain("Limpiar filtros");
});

it("aplica el rango de fechas y conserva los valores del filtro", async () => {
  vi.stubEnv("DATABASE_URL", "prueba");
  vi.mocked(listProgramRounds).mockResolvedValue([]);
  const html = renderToStaticMarkup(await Page({
    searchParams: Promise.resolve({ fecha_desde: "2026-11-01", fecha_hasta: "2026-12-31" }),
  }));
  expect(listProgramRounds).toHaveBeenCalledWith(undefined, expect.any(Date), {
    query: "", dateFrom: "2026-11-01", dateTo: "2026-12-31",
  });
  expect(html).toContain('name="fecha_desde"');
  expect(html).toContain('value="2026-11-01"');
  expect(html).toContain('name="fecha_hasta"');
  expect(html).toContain('value="2026-12-31"');
  expect(html).toContain("Limpiar filtros");
});

it("envía el orden seleccionado al repositorio y lo mantiene en la paginación", async () => {
  vi.stubEnv("DATABASE_URL", "prueba");
  vi.mocked(listProgramRounds).mockResolvedValue(Array.from({ length: 26 }, (_, index) => ({
    programSlug: "programa-de-prueba",
    programName: "Programa de prueba",
    entityName: "Entidad de prueba",
    edition: String(index + 1),
    opensOn: "2026-10-29",
    opensAt: null,
    publishedOn: "2026-10-29",
    closesAt: new Date("2026-11-19T17:00:00Z"),
    closesOn: null,
    sourceUrl: "https://example.org/convocatoria",
    status: "open" as const,
    benefitType: "financing" as const,
    lastVerifiedAt: null,
  })));
  const html = renderToStaticMarkup(await Page({
    searchParams: Promise.resolve({ orden: "deadline_asc", pagina: "1" }),
  }));
  expect(listProgramRounds).toHaveBeenCalledWith(undefined, expect.any(Date), {
    query: "", sort: "deadline_asc",
  });
  expect(html).toContain('name="orden"');
  expect(html).toContain('value="deadline_asc" selected');
  expect(html).toContain("orden=deadline_asc&amp;pagina=2");
});

it("omite parámetros repetidos y estados desconocidos", async () => {
  vi.stubEnv("DATABASE_URL", "prueba");
  vi.mocked(listProgramRounds).mockResolvedValue([]);
  await Page({ searchParams: Promise.resolve({ q: ["SENA", "Sapiencia"], estado: "otro" }) });
  expect(listProgramRounds).toHaveBeenCalledWith(undefined, expect.any(Date), { query: "" });
});

it("conserva el tipo, la búsqueda y el filtro de inscripciones abiertas al paginar", async () => {
  vi.stubEnv("DATABASE_URL", "prueba");
  vi.mocked(listProgramRounds).mockResolvedValue(Array.from({ length: 26 }, (_, index) => ({
    programSlug: "programa-de-prueba",
    programName: "Programa de prueba",
    entityName: "Entidad de prueba",
    edition: String(index + 1),
    opensOn: "2026-10-29",
    opensAt: null,
    publishedOn: "2026-10-29",
    closesAt: new Date("2026-11-19T17:00:00Z"),
    closesOn: null,
    sourceUrl: "https://example.org/convocatoria",
    status: "open" as const,
    benefitType: "financing" as const,
    lastVerifiedAt: null,
  })));
  const html = renderToStaticMarkup(await Page({
    searchParams: Promise.resolve({ q: "SENA", estado: "accepting", tipo: "financing", pagina: "2" }),
  }));
  expect(listProgramRounds).toHaveBeenCalledWith(undefined, expect.any(Date), {
    query: "SENA", status: "accepting", benefitType: "financing", page: 2,
  });
  expect(html).toContain("q=SENA&amp;estado=accepting&amp;tipo=financing&amp;pagina=3");
  expect(html).toContain("Mostrando las convocatorias 26 a 50.");
  expect(listProgramRounds).toHaveBeenCalledOnce();
  expect(html).toContain(">Anterior<");
  expect(html.match(/<li[^>]*class="round-card"/g)).toHaveLength(25);
});
