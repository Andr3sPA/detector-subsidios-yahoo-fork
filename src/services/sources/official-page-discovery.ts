import type { OpportunitySourceCandidate } from "./opportunity-discovery";

const maxPageBytes = 512 * 1024;
const maxRobotsBytes = 64 * 1024;
const maxExcerptLength = 2_000;
const minimumRequestDelayMs = 1_000;
const allowedHosts = new Set(["prosperidadsocial.gov.co", "web.icetex.gov.co", "www.ant.gov.co", "www.finagro.com.co"]);
const icetexListingUrl = "https://web.icetex.gov.co/becas/becas-para-estudios-en-el-exterior/becas-vigentes";

export const officialPageSources = [
  {
    id: "renta-ciudadana",
    name: "Renta Ciudadana",
    url: "https://prosperidadsocial.gov.co/sgpp/transferencias/renta-ciudadana/",
  },
  {
    id: "renta-joven",
    name: "Renta Joven",
    url: "https://prosperidadsocial.gov.co/sgpp/transferencias/renta-joven/",
  },
] as const;

type RobotsRule = { allow: boolean; pattern: string };
type RobotsPolicy = { rules: RobotsRule[]; crawlDelayMs: number };

function decodeHtmlEntities(value: string) {
  return value
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, "\"")
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(x[0-9a-f]+|\d+);/gi, (match, entity: string) => {
      const codePoint = entity.toLowerCase().startsWith("x")
        ? Number.parseInt(entity.slice(1), 16)
        : Number.parseInt(entity, 10);
      return Number.isInteger(codePoint) && codePoint > 0 && codePoint <= 0x10ffff
        ? String.fromCodePoint(codePoint)
        : match;
    });
}

function metadataValue(html: string, names: string[]) {
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const attributes = new Map<string, string>();
    for (const match of tag.matchAll(/([a-z:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)) {
      attributes.set(match[1].toLowerCase(), match[2] ?? match[3] ?? match[4] ?? "");
    }
    const key = attributes.get("property") ?? attributes.get("name") ?? attributes.get("itemprop");
    const content = attributes.get("content");
    if (key && content && names.includes(key.toLowerCase())) return content;
  }
  return null;
}

function validIsoDate(value: string) {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
    ? value
    : null;
}

function sourceDate(html: string, text: string) {
  const dateValue = metadataValue(html, [
    "article:modified_time",
    "article:published_time",
    "dcterms.modified",
    "dateModified",
    "datePublished",
  ]) ?? html.match(/<time\b[^>]*datetime\s*=\s*["']([^"']+)["']/i)?.[1] ?? null;
  if (dateValue) {
    const isoDate = dateValue.match(/^(\d{4}-\d{2}-\d{2})/)?.[1];
    if (isoDate) {
      const validatedDate = validIsoDate(isoDate);
      if (validatedDate) return validatedDate;
    }
  }

  const numericDate = text.match(/(?:fecha de actualización|modificado el)\s*:?\s*(?:[a-záéíóú.,]+\s*)?(\d{1,2})\/(\d{1,2})\/(\d{4})/i);
  if (numericDate) {
    const [, day, month, year] = numericDate;
    return validIsoDate(`${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`);
  }
  const spanishDate = text.match(/fecha de actualización\s*:?\s*(\d{1,2})\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\s+de\s+(\d{4})/i);
  if (!spanishDate) return null;
  const monthNumber = [
    "enero", "febrero", "marzo", "abril", "mayo", "junio",
    "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
  ].indexOf(spanishDate[2].toLowerCase()) + 1;
  return validIsoDate(
    `${spanishDate[3]}-${String(monthNumber).padStart(2, "0")}-${spanishDate[1].padStart(2, "0")}`,
  );
}

export function extractReadableOfficialPage(html: string) {
  const pageTitle = html.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i)?.[1] ?? "";
  const mainContent = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|nav|header|footer|form|noscript|svg|iframe|aside)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
    .match(/<(main|article)\b[^>]*>([\s\S]*?)<\/\1\s*>/i)?.[2];
  const content = mainContent ?? html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|nav|header|footer|form|noscript|svg|iframe|aside)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ");
  const text = decodeHtmlEntities(content
    .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/section|\/article|\/main)\b[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " "))
    .replace(/[ \t\f\v]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .replace(/\n{2,}/g, "\n")
    .trim()
    .slice(0, maxExcerptLength);

  return {
    title: decodeHtmlEntities(pageTitle.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()).slice(0, 200),
    text,
    sourceDate: sourceDate(html, text),
  };
}

function parseRobotsRules(text: string): RobotsPolicy {
  const groups: Array<{ agents: string[]; rules: RobotsRule[]; crawlDelayMs: number }> = [];
  let current: (typeof groups)[number] | null = null;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.split("#", 1)[0].trim();
    if (!line) continue;
    const separator = line.indexOf(":");
    if (separator < 0) continue;
    const name = line.slice(0, separator).trim().toLowerCase();
    const value = line.slice(separator + 1).trim();
    if (name === "user-agent") {
      if (!current || current.rules.length > 0 || current.crawlDelayMs > 0) {
        current = { agents: [], rules: [], crawlDelayMs: 0 };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
    } else if (current && name === "disallow" && value) {
      current.rules.push({ allow: false, pattern: value });
    } else if (current && name === "allow" && value) {
      current.rules.push({ allow: true, pattern: value });
    } else if (current && name === "crawl-delay" && /^\d+(?:\.\d+)?$/.test(value)) {
      current.crawlDelayMs = Number(value) * 1_000;
    }
  }

  const applicable = groups.filter((group) => group.agents.includes("*")
    || group.agents.includes("detectorsubsidios"));
  const longestDelay = applicable.reduce((delay, group) => Math.max(delay, group.crawlDelayMs), 0);
  if (longestDelay > 600_000) {
    throw new Error("Robots.txt publica una espera superior al límite operativo de diez minutos.");
  }
  return {
    crawlDelayMs: Math.max(minimumRequestDelayMs, longestDelay),
    rules: applicable.flatMap((group) => group.rules),
  };
}

function robotsAllowsPath(policy: RobotsPolicy, path: string) {
  const matchingRules = policy.rules.filter(({ pattern }) => {
    const endAnchored = pattern.endsWith("$");
    const body = endAnchored ? pattern.slice(0, -1) : pattern;
    const escaped = body.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
    return new RegExp(`^${escaped}${endAnchored ? "$" : ""}`).test(path);
  });
  matchingRules.sort((left, right) => {
    const specificity = (rule: RobotsRule) => rule.pattern.replace(/[*$]/g, "").length;
    return specificity(right) - specificity(left) || Number(right.allow) - Number(left.allow);
  });
  return matchingRules[0]?.allow ?? true;
}

async function readLimitedBody(response: Response, maxBytes: number) {
  const contentLength = response.headers.get("content-length");
  if (contentLength && Number(contentLength) > maxBytes) {
    await response.body?.cancel();
    throw new Error("La página oficial supera el tamaño máximo permitido.");
  }
  if (!response.body) throw new Error("La página oficial respondió sin contenido.");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw new Error("La página oficial supera el tamaño máximo permitido.");
    }
    chunks.push(value);
  }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: true }).decode(body);
}

function assertAllowedSource(urlValue: string) {
  const url = new URL(urlValue);
  if (url.protocol !== "https:" || !allowedHosts.has(url.hostname) || url.username || url.password) {
    throw new Error("La fuente del candidato no pertenece al dominio oficial permitido.");
  }
  return url;
}

export function createOfficialPageReader(
  request: typeof fetch = fetch,
  wait: (milliseconds: number) => Promise<void> = (milliseconds) =>
    new Promise((resolve) => setTimeout(resolve, milliseconds)),
) {
  const policies = new Map<string, RobotsPolicy>();
  let delayBeforeNextRequest = minimumRequestDelayMs;
  let hasRequested = false;

  const get = async (url: URL, maxBytes: number) => {
    if (hasRequested) await wait(delayBeforeNextRequest);
    hasRequested = true;
    const response = await request(url, {
      headers: {
        accept: url.pathname === "/robots.txt" ? "text/plain" : "text/html",
        "user-agent": "DetectorSubsidios/0.1 (+https://github.com/YahooAcoooount/detector_subsidios)",
      },
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 404 && url.pathname === "/robots.txt") {
      await response.body?.cancel();
      return { response, text: "" };
    }
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(`La fuente oficial respondió HTTP ${response.status}.`);
    }
    const expectedType = url.pathname === "/robots.txt" ? "text/plain" : "text/html";
    const actualType = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
    if (actualType !== expectedType) {
      await response.body?.cancel();
      throw new Error(`Tipo de contenido no admitido en la fuente oficial: ${actualType ?? "desconocido"}.`);
    }
    return { response, text: await readLimitedBody(response, maxBytes) };
  };

  return async (url: string) => {
    const sourceUrl = assertAllowedSource(url);
    let policy = policies.get(sourceUrl.origin);
    if (!policy) {
      const robotsUrl = new URL("/robots.txt", sourceUrl.origin);
      const { text } = await get(robotsUrl, maxRobotsBytes);
      policy = parseRobotsRules(text);
      policies.set(sourceUrl.origin, policy);
      delayBeforeNextRequest = policy.crawlDelayMs;
    }
    if (!robotsAllowsPath(policy, sourceUrl.pathname + sourceUrl.search)) {
      throw new Error(`Robots.txt no permite consultar la fuente oficial ${sourceUrl.href}.`);
    }

    const { text: html } = await get(sourceUrl, maxPageBytes);
    return html;
  };
}

export async function inventoryIcetexScholarships(
  knownUrls: readonly string[],
  request?: typeof fetch,
  wait?: (milliseconds: number) => Promise<void>,
) {
  const read = createOfficialPageReader(request, wait);
  const html = await read(icetexListingUrl);
  const listUrl = new URL(icetexListingUrl);
  const links = new Set<string>();

  for (const [, attrs] of html.replace(/<!--[\s\S]*?-->/g, "").matchAll(/<a\s+([^>]+)>/gi)) {
    const classes = attrs.match(/(?:^|\s)class\s*=\s*["']([^"']*)["']/i)?.[1].split(/\s+/);
    const href = attrs.match(/(?:^|\s)href\s*=\s*["']([^"']*)["']/i)?.[1];
    if (!classes?.includes("lnk_art_nuevo_cred") || !href || !URL.canParse(href, listUrl)) continue;
    const link = new URL(href, listUrl);
    if (link.origin !== listUrl.origin || link.username || link.password) continue;
    const slug = link.pathname.match(/^\/(?:es\/)?-\/([a-z0-9-]+)\/?$/)?.[1];
    if (slug) links.add(`${listUrl.origin}/es/-/${slug}`);
  }

  if (!links.size) throw new Error("El listado de ICETEX no devolvió enlaces de becas reconocibles.");
  const known = new Set(knownUrls);
  return [...links].map((url) => ({ url, inCatalog: known.has(url) }));
}

export async function discoverOfficialPageCandidates(
  request?: typeof fetch,
  wait?: (milliseconds: number) => Promise<void>,
) {
  const read = createOfficialPageReader(request, wait);
  const candidates: OpportunitySourceCandidate[] = [];
  for (const source of officialPageSources) {
    const html = await read(source.url);
    const page = extractReadableOfficialPage(html);
    if (!page.text) throw new Error(`La página oficial ${source.id} no contiene texto legible.`);
    const evidenceText = [
      page.title ? `Título de la página: ${page.title}` : `Programa: ${source.name}`,
      page.sourceDate ? `Fecha publicada en la página: ${page.sourceDate}` : null,
      page.text,
      `URL oficial: ${source.url}`,
    ].filter((line): line is string => line !== null).join("\n");
    candidates.push({
      id: source.id,
      name: source.name,
      attribution: "Prosperidad Social",
      license: "No se presume licencia",
      url: source.url,
      evidenceText,
      reviewStatus: "official-page-human-review-required",
    });
  }

  return candidates;
}
