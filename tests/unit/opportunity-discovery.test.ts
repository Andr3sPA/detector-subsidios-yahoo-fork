import { expect, it } from "vitest";
import { discoverOpportunitySourceCandidates } from "../../src/services/sources/opportunity-discovery";

function response(results: unknown[], status = 200, contentType = "application/json") {
  return new Response(JSON.stringify({ results }), {
    status,
    headers: { "content-type": contentType },
  });
}

function dataset(overrides: {
  id?: string;
  domain?: string;
  name?: string;
  type?: string;
  attribution?: string;
  license?: string;
  columns?: string[];
} = {}) {
  return {
    resource: {
      id: overrides.id ?? "abcd-1234",
      name: overrides.name ?? "Becas vigentes",
      type: overrides.type ?? "dataset",
      attribution: overrides.attribution ?? "Entidad pública",
      columns_name: overrides.columns ?? ["edicion", "fecha_apertura", "fecha_cierre"],
      columns_description: [],
    },
    metadata: {
      domain: overrides.domain ?? "www.datos.gov.co",
      license: overrides.license ?? "Creative Commons Attribution | Share Alike 4.0 International",
    },
  };
}

it("busca diez páginas acotadas de metadatos y deduplica datasets licenciados", async () => {
  const requested: URL[] = [];
  const waits: number[] = [];
  const { candidates, searches } = await discoverOpportunitySourceCandidates(async (input) => {
    requested.push(new URL(String(input)));
    return response([dataset(), dataset({ id: "efgh-5678", name: "Apoyos educativos", license: "Creative Commons Attribution 4.0 International" })]);
  }, async (milliseconds) => { waits.push(milliseconds); });

  expect(searches).toBe(10);
  expect(requested.map((url) => url.searchParams.get("q"))).toEqual([
    "convocatoria", "becas", "subsidio", "apoyo económico", "capital semilla", "estímulos culturales", "formación gratuita",
    "cofinanciación productiva", "incentivo a la capitalización", "alivio financiero agropecuario",
  ]);
  expect(requested.every((url) =>
    url.origin === "https://api.us.socrata.com"
    && url.pathname === "/api/catalog/v1"
    && url.searchParams.get("search_context") === "datos.gov.co"
    && url.searchParams.get("limit") === "5")).toBe(true);
  expect(waits).toEqual(Array(9).fill(1_000));
  expect(candidates).toHaveLength(2);
  expect(candidates[0]).toMatchObject({
    id: "abcd-1234",
    license: "CC BY-SA 4.0",
    url: "https://www.datos.gov.co/d/abcd-1234",
    reviewStatus: "metadata-only-human-review-required",
  });
});

it("omite fuentes no oficiales, sin licencia explícita o con indicadores de datos personales", async () => {
  const { candidates, skipped } = await discoverOpportunitySourceCandidates(async () => response([
    dataset({ domain: "otro.gov.co" }),
    dataset({ id: "ijkl-9012", license: "No especificada" }),
    dataset({ id: "mnop-3456", columns: ["id_persona", "estado"] }),
    dataset({ id: "qrst-7890", type: "story" }),
  ]), async () => {});

  expect(candidates).toEqual([]);
  expect(skipped).toBe(40);
});

it("omite datasets cuyos campos indican nombres o atributos personales", async () => {
  const { candidates, skipped } = await discoverOpportunitySourceCandidates(async () => response([
    dataset({ id: "uvwx-1234", columns: ["nombre_ganador", "a_o"] }),
    dataset({ id: "yzab-5678", columns: ["año", "género", "edad"] }),
  ]), async () => {});

  expect(candidates).toEqual([]);
  expect(skipped).toBe(20);
});

it("no envía atribuciones que no identifican una entidad institucional", async () => {
  const { candidates } = await discoverOpportunitySourceCandidates(async () =>
    response([dataset({ attribution: "Andrea Torres" })]), async () => {});

  expect(candidates[0]?.attribution).toBeNull();
  expect(candidates[0]?.evidenceText).not.toContain("Andrea Torres");
});

it("falla explícitamente en respuestas HTTP o tipos de contenido inesperados", async () => {
  await expect(discoverOpportunitySourceCandidates(
    async () => response([], 429),
    async () => {},
  )).rejects.toThrow("HTTP 429");
  await expect(discoverOpportunitySourceCandidates(
    async () => response([], 200, "text/html"),
    async () => {},
  )).rejects.toThrow("Tipo de contenido no admitido");
});

it("reutiliza ETag y Last-Modified para el catálogo oficial y no vuelve a parsear un 304", async () => {
  const requested: Array<{ url: URL; headers: Headers }> = [];
  const reads: string[] = [];
  const writes: Array<{ key: string; etag: string | null; lastModified: string | null }> = [];
  const { candidates } = await discoverOpportunitySourceCandidates(async (input, init) => {
    const url = new URL(String(input));
    const headers = new Headers(init?.headers);
    requested.push({ url, headers });
    if (url.searchParams.get("q") === "convocatoria") {
      return new Response(null, { status: 304, headers: { etag: '"cached-v1"' } });
    }
    return new Response(JSON.stringify({ results: [] }), {
      headers: { "content-type": "application/json", etag: '"fresh-v2"', "last-modified": "Mon, 07 Dec 2026 12:00:00 GMT" },
    });
  }, async () => {}, {
    read: async (key) => {
      reads.push(key);
      return key === "convocatoria" ? { etag: '"cached-v1"', lastModified: "Mon, 30 Nov 2026 12:00:00 GMT" } : null;
    },
    write: async (key, etag, lastModified) => { writes.push({ key, etag, lastModified }); },
  });

  expect(candidates).toEqual([]);
  expect(reads).toHaveLength(7);
  expect(requested[0].headers.get("if-none-match")).toBe('"cached-v1"');
  expect(requested[0].headers.get("if-modified-since")).toBe("Mon, 30 Nov 2026 12:00:00 GMT");
  expect(requested[0].headers.get("user-agent")).toContain("DetectorSubsidios");
  expect(writes).toHaveLength(6);
  expect(requested.slice(7).every(({ headers }) => !headers.has("if-none-match"))).toBe(true);
  expect(writes[0]).toMatchObject({ etag: '"fresh-v2"', lastModified: "Mon, 07 Dec 2026 12:00:00 GMT" });
});
