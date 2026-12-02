export const prosperidadSocialFeedUrl = "https://prosperidadsocial.gov.co/feed/";

const allowedHosts = new Set(["prosperidadsocial.gov.co", "www.prosperidadsocial.gov.co"]);
const maxFeedBytes = 256 * 1024;
const maxFeedItems = 20;
const nonCallSignal = /\b(?:pagos?|transferencias?|consultas?|giros?|beneficiarios?|ciclos?)\b/;

export type RssReviewSignal = "unclassified" | "likely-payment-or-service-notice";

export interface ProsperidadRssCandidate {
  url: string;
  publishedAt: string;
  reviewSignal: RssReviewSignal;
  reviewStatus: "human-review-required";
}

export interface ProsperidadRssResult {
  candidates: ProsperidadRssCandidate[];
  skippedItems: number;
}

function decodeXmlText(value: string): string {
  const cdata: string[] = [];
  const protectedValue = value
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, (_match, content: string) => {
      const token = `\u0000${cdata.length}\u0000`;
      cdata.push(content);
      return token;
    });

  if (protectedValue.includes("<")) {
    throw new Error("RSS contiene marcado inesperado en un campo de texto.");
  }

  const withoutEntities = protectedValue.replace(/&(amp|lt|gt|quot|apos|#\d+|#x[\da-f]+);/gi, "");
  if (withoutEntities.includes("&")) {
    throw new Error("RSS contiene una entidad XML no admitida o sin escapar.");
  }

  const encoded = protectedValue.replace(/&(amp|lt|gt|quot|apos|#\d+|#x[\da-f]+);/gi, (match, entity: string) => {
    switch (entity.toLowerCase()) {
      case "amp": return "&";
      case "lt": return "<";
      case "gt": return ">";
      case "quot": return "\"";
      case "apos": return "'";
      default: {
        const codePoint = entity.toLowerCase().startsWith("#x")
          ? Number.parseInt(entity.slice(2), 16)
          : Number.parseInt(entity.slice(1), 10);
        if (!Number.isInteger(codePoint) || codePoint <= 0 ||
          codePoint > 0x10ffff || (codePoint >= 0xd800 && codePoint <= 0xdfff)) {
          throw new Error("RSS contiene una entidad XML numérica inválida.");
        }
        return String.fromCodePoint(codePoint);
      }
    }
  });

  return encoded.replace(/\u0000(\d+)\u0000/g, (_match, index: string) => cdata[Number(index)]);
}

function readTextElement(xml: string, name: string): string | null {
  const match = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}\\s*>`, "i"));
  return match ? decodeXmlText(match[1]).trim() : null;
}

function canonicalOfficialUrl(value: string): string | null {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }

  if (url.protocol !== "https:" || !allowedHosts.has(url.hostname) ||
    url.port || url.username || url.password) {
    return null;
  }
  url.hash = "";
  return url.href;
}

function reviewSignal(title: string, categories: string[]): RssReviewSignal {
  const normalized = `${title} ${categories.join(" ")}`
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
  return nonCallSignal.test(normalized) ? "likely-payment-or-service-notice" : "unclassified";
}

export function parseProsperidadSocialRss(xml: string): ProsperidadRssResult {
  if (Buffer.byteLength(xml, "utf8") > maxFeedBytes) {
    throw new Error("RSS supera el tamaño máximo permitido.");
  }
  if (/<!DOCTYPE|<!ENTITY/i.test(xml) || !/<rss(?:\s|>)/i.test(xml)) {
    throw new Error("El documento no es un RSS válido o contiene declaraciones XML no admitidas.");
  }

  const items = [...xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item\s*>/gi)];
  if (items.length > maxFeedItems) {
    throw new Error(`RSS supera el máximo de ${maxFeedItems} elementos.`);
  }

  const candidates: ProsperidadRssCandidate[] = [];
  const seenUrls = new Set<string>();
  let skippedItems = 0;

  for (const [, item] of items) {
    const rawUrl = readTextElement(item, "link");
    const rawDate = readTextElement(item, "pubDate");
    const title = readTextElement(item, "title");
    const categories = [...item.matchAll(/<category(?:\s[^>]*)?>([\s\S]*?)<\/category\s*>/gi)]
      .map(([, category]) => decodeXmlText(category).trim());
    const url = rawUrl ? canonicalOfficialUrl(rawUrl) : null;
    const date = rawDate ? new Date(rawDate) : null;

    if (!url || !title || !date || Number.isNaN(date.getTime()) || seenUrls.has(url)) {
      skippedItems += 1;
      continue;
    }

    seenUrls.add(url);
    candidates.push({
      url,
      publishedAt: date.toISOString(),
      reviewSignal: reviewSignal(title, categories),
      reviewStatus: "human-review-required",
    });
  }

  return { candidates, skippedItems };
}

async function readBoundedBody(response: Response): Promise<string> {
  const lengthHeader = response.headers.get("content-length");
  if (lengthHeader && Number(lengthHeader) > maxFeedBytes) {
    await response.body?.cancel();
    throw new Error("RSS supera el tamaño máximo permitido.");
  }
  if (!response.body) {
    throw new Error("La respuesta RSS no contiene cuerpo.");
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalLength = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalLength += value.byteLength;
    if (totalLength > maxFeedBytes) {
      await reader.cancel();
      throw new Error("RSS supera el tamaño máximo permitido.");
    }
    chunks.push(value);
  }

  const bytes = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

export async function fetchProsperidadSocialRss(
  request: typeof fetch = fetch,
): Promise<ProsperidadRssResult> {
  const response = await request(prosperidadSocialFeedUrl, {
    method: "GET",
    headers: { accept: "application/rss+xml" },
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`RSS de Prosperidad Social respondió HTTP ${response.status}.`);
  }

  const contentType = response.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  if (contentType !== "application/rss+xml") {
    await response.body?.cancel();
    throw new Error(`Tipo de contenido RSS no admitido: ${contentType ?? "desconocido"}.`);
  }

  return parseProsperidadSocialRss(await readBoundedBody(response));
}
