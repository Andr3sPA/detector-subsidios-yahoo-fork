import { antCampoMilagroSucre } from "./ant-campo-milagro";
import { createOfficialPageReader, extractReadableOfficialPage } from "./official-page-discovery";

const ruralSupportSources = {
  ant: {
    url: "https://www.ant.gov.co/prensa/noticias",
    links: /<a\s+href="(\/prensa\/noticias\/[a-z0-9-]+)"[^>]*\bclass="link-news"[^>]*>([\s\S]*?)<\/a>/gi,
  },
  finagro: {
    url: "https://www.finagro.com.co/transparencia-acceso-informacion-publica/normativa/circulares",
    links: /<a\s+href="(\/transparencia-y-acceso-informacion-publica\/normativa\/circulares\/circular-externa-[a-z0-9-]+)"\s+rel="bookmark">([\s\S]*?)<\/article>/gi,
  },
};

const supportSignal = /cofinancia|convocatoria|\bICR\b|\bLEC\b|incentivo|alivio|subsidio|compra de cartera|normalizaci[oó]n de cartera/i;

export async function inventoryRuralSupport(
  source: keyof typeof ruralSupportSources,
  read = createOfficialPageReader(),
) {
  const { url, links } = ruralSupportSources[source];
  const html = (await read(url)).replace(/<!--[\s\S]*?-->/g, "");
  const entries = new Map<string, boolean>();
  let inspected = 0;
  for (const [, path, content] of html.matchAll(links)) {
    inspected += 1;
    if (!supportSignal.test(extractReadableOfficialPage(content).text)) continue;
    const candidateUrl = new URL(path, url).href;
    entries.set(candidateUrl, candidateUrl === antCampoMilagroSucre.sourceUrl);
  }
  if (!inspected) throw new Error(`No se reconocieron entradas en el índice oficial de ${source}.`);
  return { inspected, candidates: [...entries].map(([url, inCatalog]) => ({ url, inCatalog })) };
}
