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
  license?: string;
  columns?: string[];
} = {}) {
  return {
    resource: {
      id: overrides.id ?? "abcd-1234",
      name: overrides.name ?? "Becas vigentes",
      type: overrides.type ?? "dataset",
      attribution: "Entidad pública",
      columns_name: overrides.columns ?? ["edicion", "fecha_apertura", "fecha_cierre"],
      columns_description: [],
    },
    metadata: {
      domain: overrides.domain ?? "www.datos.gov.co",
      license: overrides.license ?? "Creative Commons Attribution | Share Alike 4.0 International",
    },
  };
}

it("busca solo cuatro páginas acotadas de metadatos y deduplica datasets licenciados", async () => {
  const requested: URL[] = [];
  const waits: number[] = [];
  const { candidates, searches } = await discoverOpportunitySourceCandidates(async (input) => {
    requested.push(new URL(String(input)));
    return response([dataset(), dataset({ id: "efgh-5678", name: "Apoyos educativos", license: "Creative Commons Attribution 4.0 International" })]);
  }, async (milliseconds) => { waits.push(milliseconds); });

  expect(searches).toBe(4);
  expect(requested).toHaveLength(4);
  expect(requested.every((url) =>
    url.origin === "https://api.us.socrata.com"
    && url.pathname === "/api/catalog/v1"
    && url.searchParams.get("search_context") === "datos.gov.co"
    && url.searchParams.get("limit") === "5")).toBe(true);
  expect(waits).toEqual([1_000, 1_000, 1_000]);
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
  expect(skipped).toBe(16);
});

it("omite datasets cuyos campos indican nombres o atributos personales", async () => {
  const { candidates, skipped } = await discoverOpportunitySourceCandidates(async () => response([
    dataset({ id: "uvwx-1234", columns: ["nombre_ganador", "a_o"] }),
    dataset({ id: "yzab-5678", columns: ["año", "género", "edad"] }),
  ]), async () => {});

  expect(candidates).toEqual([]);
  expect(skipped).toBe(8);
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
