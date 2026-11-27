import { z } from "zod";

const pageOptions = z.object({
  limit: z.number().int().min(1).max(100).default(25),
  offset: z.number().int().min(0).default(0),
});

export type SocrataPageOptions = { limit?: number; offset?: number };

export async function fetchSocrataPage(
  source: { datasetId: string; label: string; fields: string },
  options: SocrataPageOptions,
  request: typeof fetch,
) {
  const { limit, offset } = pageOptions.parse(options);
  const datasetId = z.string().regex(/^[a-z0-9]{4}-[a-z0-9]{4}$/).parse(source.datasetId);
  const url = new URL(`https://www.datos.gov.co/resource/${datasetId}.json`);
  url.search = new URLSearchParams({
    "$select": source.fields,
    "$order": ":id",
    "$limit": String(limit),
    "$offset": String(offset),
  }).toString();

  const headers = new Headers({ Accept: "application/json" });
  const token = process.env.SOCRATA_APP_TOKEN?.trim();
  if (token) headers.set("X-App-Token", token);
  const response = await request(url, {
    headers,
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`${source.label} respondió con HTTP ${response.status}.`);
  const rows = z.array(z.unknown()).max(limit).parse(await response.json());
  const nextOffset = rows.length === limit && Number.isSafeInteger(offset + limit)
    ? offset + limit
    : null;
  return { rows, nextOffset };
}
