import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const officialHosts = new Set([
  "prosperidadsocial.gov.co",
  "www.sena.edu.co",
  "www.agenciaatenea.gov.co",
  "vivienda.meta.gov.co",
  "historico.sena.edu.co",
  "www.fondoemprender.com",
  "devx.meta.gov.co",
  "sapiencia.gov.co",
  "web.icetex.gov.co",
]);
const fallbackHosts = new Set(["vivienda.meta.gov.co", "devx.meta.gov.co"]);
const allowedContentTypes = new Set(["text/html", "application/pdf"]);

export async function verifySourceLink(reference, request = fetch) {
  const url = new URL(reference.url);
  const expectedContentType = reference.contentType ?? "text/html";
  if (url.protocol !== "https:" || !officialHosts.has(url.hostname) ||
    url.port || url.username || url.password || url.search || url.hash ||
    !allowedContentTypes.has(expectedContentType)) {
    throw new Error(`URL fuera del registro de dominios oficiales: ${reference.name}`);
  }

  try {
    const response = await request(url, {
      method: "HEAD",
      redirect: "manual",
      signal: AbortSignal.timeout(12_000),
    });
    if (fallbackHosts.has(url.hostname) && response.status === 500) {
      const fallback = await request(url, {
        method: "GET",
        redirect: "manual",
        signal: AbortSignal.timeout(12_000),
      });
      await fallback.body?.cancel();
      const fallbackType = fallback.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
      return {
        name: reference.name,
        status: fallback.status,
        reachable: fallback.status === 200 && fallbackType === expectedContentType,
      };
    }

    const responseType = response.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
    return {
      name: reference.name,
      status: response.status,
      reachable: response.status === 200 && responseType === expectedContentType,
    };
  } catch {
    return { name: reference.name, status: null, reachable: false };
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const registryUrl = new URL("../src/services/sources/official-program-links.json", import.meta.url);
  const registry = JSON.parse(await readFile(registryUrl, "utf8"));
  // Check links sequentially to avoid concurrent requests to the same publisher.
  for (const reference of registry) {
    const result = await verifySourceLink(reference);
    console.log(JSON.stringify(result));
    if (!result.reachable) process.exitCode = 1;
  }
}
