import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const officialHosts = new Set([
  "prosperidadsocial.gov.co",
  "www.sena.edu.co",
  "www.agenciaatenea.gov.co",
  "vivienda.meta.gov.co",
]);

export async function verifySourceLink(reference, request = fetch) {
  const url = new URL(reference.url);
  if (url.protocol !== "https:" || !officialHosts.has(url.hostname) ||
    url.port || url.username || url.password || url.search || url.hash) {
    throw new Error(`URL fuera del registro de dominios oficiales: ${reference.name}`);
  }

  try {
    const response = await request(url, {
      method: "HEAD",
      redirect: "manual",
      signal: AbortSignal.timeout(12_000),
    });
    const isHtml = response.headers.get("content-type")?.split(";")[0]?.trim() === "text/html";
    return {
      name: reference.name,
      status: response.status,
      reachable: response.status === 200 && isHtml,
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
