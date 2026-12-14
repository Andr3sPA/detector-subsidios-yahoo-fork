import { z } from "zod";

const cachedSearchTerms = [
  "convocatoria",
  "becas",
  "subsidio",
  "apoyo económico",
  "capital semilla",
  "estímulos culturales",
  "formación gratuita",
] as const;

export const opportunityDiscoverySearchTerms = [
  ...cachedSearchTerms,
  "cofinanciación productiva",
  "incentivo a la capitalización",
  "alivio financiero agropecuario",
] as const;
const pageSize = 5;
const maxResponseBytes = 512 * 1024;
const maxValidatorLength = 512;
const sensitiveField = /persona|beneficiari|c[eé]dula|documento|nombre|apellid|ganador|ganadora|postulante|seleccionad|correo|email|tel[eé]fono|direcci[oó]n|fecha.{0,12}nacimiento|id.{0,8}usuario|g[eé]nero|edad|grupo.{0,8}[eé]tnico|discapacidad|v[ií]ctima/i;
const institutionalAttribution = /\b(entidad|ministerio|secretar[ií]a|instituto|departamento|alcald[ií]a|gobernaci[oó]n|unidad|agencia|fondo|universidad|sena|icetex|dane|funci[oó]n p[uú]blica)\b/i;

const searchResponseSchema = z.object({
  results: z.array(z.object({
    resource: z.object({
      id: z.string().regex(/^[a-z0-9]{4}-[a-z0-9]{4}$/),
      name: z.string().min(1).max(300),
      type: z.string(),
      attribution: z.string().nullable().optional(),
      columns_name: z.array(z.string()).max(500).optional(),
      columns_description: z.array(z.string()).max(500).optional(),
    }).passthrough(),
    metadata: z.object({
      domain: z.string(),
      license: z.string().optional(),
    }).passthrough(),
  }).passthrough()).max(pageSize),
}).passthrough();

export type OpportunitySourceCandidate = {
  id: string;
  name: string;
  attribution: string | null;
  license: "CC BY-SA 4.0" | "CC BY 4.0" | "CC0 1.0" | "No se presume licencia";
  url: string;
  evidenceText: string;
  reviewStatus: "metadata-only-human-review-required" | "official-page-human-review-required";
};

export type OpportunityDiscoverySearchCache = {
  read: (searchKey: string) => Promise<{ etag: string | null; lastModified: string | null } | null>;
  write: (searchKey: string, etag: string | null, lastModified: string | null) => Promise<void>;
};

function responseValidator(response: Response, header: string) {
  const value = response.headers.get(header)?.trim();
  return value && value.length <= maxValidatorLength && !/[\r\n]/.test(value) ? value : null;
}

function recognizedLicense(value: string | undefined): OpportunitySourceCandidate["license"] | null {
  if (!value) return null;
  if (/creative commons attribution\s*\|\s*share alike 4\.0 international/i.test(value)) return "CC BY-SA 4.0";
  if (/creative commons attribution 4\.0 international/i.test(value)) return "CC BY 4.0";
  if (/public domain dedication.*cc0|cc0 1\.0/i.test(value)) return "CC0 1.0";
  return null;
}

function containsSensitiveFields(names: string[], descriptions: string[]) {
  return [...names, ...descriptions].some((field) => sensitiveField.test(field));
}

async function readJsonBody(response: Response) {
  const contentLength = response.headers.get("content-length");
  if (contentLength && Number(contentLength) > maxResponseBytes) {
    await response.body?.cancel();
    throw new Error("La respuesta del catálogo Socrata supera el tamaño máximo permitido.");
  }
  if (!response.body) throw new Error("El catálogo Socrata respondió sin contenido.");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxResponseBytes) {
      await reader.cancel();
      throw new Error("La respuesta del catálogo Socrata supera el tamaño máximo permitido.");
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)) as unknown;
}

export async function discoverOpportunitySourceCandidates(
  request: typeof fetch = fetch,
  wait: (milliseconds: number) => Promise<void> = (milliseconds) =>
    new Promise((resolve) => setTimeout(resolve, milliseconds)),
  cache?: OpportunityDiscoverySearchCache,
) {
  const candidates = new Map<string, OpportunitySourceCandidate>();
  let skipped = 0;

  for (let index = 0; index < opportunityDiscoverySearchTerms.length; index += 1) {
    if (index > 0) await wait(1_000);
    const term = opportunityDiscoverySearchTerms[index];
    // La restricción de la tabla de validadores cubre las siete consultas originales.
    const termCache = index < cachedSearchTerms.length ? cache : undefined;
    const url = new URL("https://api.us.socrata.com/api/catalog/v1");
    url.search = new URLSearchParams({
      search_context: "datos.gov.co",
      q: term,
      limit: String(pageSize),
    }).toString();
    const previous = await termCache?.read(term);
    const headers = new Headers({
      accept: "application/json",
      "cache-control": "max-age=3600",
      "user-agent": "DetectorSubsidios/0.1 (+https://github.com/YahooAcoooount/detector_subsidios)",
    });
    if (previous?.etag) headers.set("if-none-match", previous.etag);
    if (previous?.lastModified) headers.set("if-modified-since", previous.lastModified);
    const response = await request(url, {
      headers,
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 304) {
      await response.body?.cancel();
      if (!previous?.etag && !previous?.lastModified) {
        throw new Error("El catálogo Socrata devolvió 304 sin un validador guardado.");
      }
      continue;
    }
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(`El catálogo Socrata respondió HTTP ${response.status}.`);
    }
    const contentType = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
    if (contentType !== "application/json") {
      await response.body?.cancel();
      throw new Error(`Tipo de contenido no admitido en el catálogo Socrata: ${contentType ?? "desconocido"}.`);
    }

    const results = searchResponseSchema.parse(await readJsonBody(response)).results;
    await termCache?.write(
      term,
      responseValidator(response, "etag") ?? previous?.etag ?? null,
      responseValidator(response, "last-modified") ?? previous?.lastModified ?? null,
    );
    for (const { resource, metadata } of results) {
      const license = recognizedLicense(metadata.license);
      if (metadata.domain !== "www.datos.gov.co" || resource.type !== "dataset" || !license) {
        skipped += 1;
        continue;
      }
      if (
        containsSensitiveFields(resource.columns_name ?? [], resource.columns_description ?? [])
        || sensitiveField.test(resource.name)
        || sensitiveField.test(resource.attribution ?? "")
      ) {
        skipped += 1;
        continue;
      }
      const rawAttribution = resource.attribution?.slice(0, 120) ?? null;
      const attribution = rawAttribution && institutionalAttribution.test(rawAttribution)
        ? rawAttribution
        : null;
      const evidenceText = [
        `Título: ${resource.name.slice(0, 180)}`,
        attribution ? `Entidad atribuida: ${attribution}` : null,
        `Licencia: ${license}`,
      ].filter((line): line is string => line !== null).join("\n");
      candidates.set(resource.id, {
        id: resource.id,
        name: resource.name,
        attribution,
        license,
        url: `https://www.datos.gov.co/d/${resource.id}`,
        evidenceText,
        reviewStatus: "metadata-only-human-review-required",
      });
    }
  }

  return { candidates: [...candidates.values()], skipped, searches: opportunityDiscoverySearchTerms.length };
}
