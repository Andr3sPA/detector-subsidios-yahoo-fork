import { z } from "zod";

const pageOptions = z.object({
  limit: z.number().int().min(1).max(100).default(25),
  offset: z.number().int().min(0).default(0),
});

export type SocrataPageOptions = { limit?: number; offset?: number };

const MAX_ATTEMPTS = 3;
const BASE_RETRY_DELAY_MS = 250;
const MAX_RETRY_DELAY_MS = 5_000;

function retryDelay(response: Response, attempt: number) {
  const retryAfter = response.headers.get("retry-after")?.trim();
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds) && seconds >= 0) {
      return Math.min(seconds * 1_000, MAX_RETRY_DELAY_MS);
    }
    const retryAt = Date.parse(retryAfter);
    if (Number.isFinite(retryAt)) {
      return Math.min(Math.max(retryAt - Date.now(), 0), MAX_RETRY_DELAY_MS);
    }
  }
  return Math.min(BASE_RETRY_DELAY_MS * (2 ** (attempt - 1)), MAX_RETRY_DELAY_MS);
}

function isRetryableStatus(status: number) {
  return status === 408 || status === 429 || status >= 500;
}

async function wait(delayMs: number) {
  await new Promise((resolve) => setTimeout(resolve, delayMs));
}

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

  let response: Response | null = null;
  let lastError: unknown = null;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    try {
      response = await request(url, {
        headers,
        redirect: "error",
        signal: AbortSignal.timeout(10_000),
      });
    } catch (error) {
      lastError = error;
      if (attempt === MAX_ATTEMPTS) throw error;
      await wait(BASE_RETRY_DELAY_MS * (2 ** (attempt - 1)));
      continue;
    }

    if (response.ok) break;
    if (!isRetryableStatus(response.status)) {
      throw new Error(`${source.label} respondió con HTTP ${response.status}.`);
    }
    if (attempt === MAX_ATTEMPTS) {
      throw new Error(`${source.label} respondió con HTTP ${response.status}.`);
    }
    await wait(retryDelay(response, attempt));
  }

  if (!response?.ok) {
    if (lastError) throw lastError;
    throw new Error(`${source.label} no respondió después de ${MAX_ATTEMPTS} intentos.`);
  }
  const rows = z.array(z.unknown()).max(limit).parse(await response.json());
  const nextOffset = rows.length === limit && Number.isSafeInteger(offset + limit)
    ? offset + limit
    : null;
  return { rows, nextOffset };
}
