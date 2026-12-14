import { readFile } from "node:fs/promises";
import { expect, it } from "vitest";
import {
  discoverySourceItem,
} from "../../src/services/sources/gemini-opportunity-discovery";
import {
  discoverOfficialPageCandidates,
  extractReadableOfficialPage,
  inventoryIcetexScholarships,
} from "../../src/services/sources/official-page-discovery";
import {
  officialPageReviewCandidates,
  officialProgramLeads,
  removeCandidatesAlreadyInDiscoveryQueue,
  uniqueOfficialPageReviewCandidates,
} from "../../src/services/sources/official-page-review";

const rentaJovenFixture = await readFile("tests/fixtures/official-pages/renta-joven.html", "utf8");
const icetexFixture = await readFile("tests/fixtures/official-pages/icetex-calendar.html", "utf8");

it("inventories official ICETEX cards once and distinguishes URLs already in the curated catalog", async () => {
  const known = "https://web.icetex.gov.co/es/-/beca-conocida";
  const requests: string[] = [];
  const entries = await inventoryIcetexScholarships([known], async (input) => {
    const url = new URL(String(input));
    requests.push(url.pathname);
    if (url.pathname === "/robots.txt") {
      return new Response("User-agent: *\nDisallow:", { headers: { "content-type": "text/plain" } });
    }
    return new Response(`
      <a href="/-/beca-conocida?tracking=1" class="lnk_art_nuevo_cred">Beca conocida</a>
      <a class="link lnk_art_nuevo_cred" href="${known}#detalle">Duplicado</a>
      <a class="lnk_art_nuevo_cred" href="/es/-/beca-nueva">Beca nueva</a>
      <a class="lnk_art_nuevo_cred" href="https://example.com/es/-/externa">Otro dominio</a>
      <a href="/es/-/noticia">Navegación</a>
    `, { headers: { "content-type": "text/html" } });
  }, async () => undefined);

  expect(requests).toEqual(["/robots.txt", "/becas/becas-para-estudios-en-el-exterior/becas-vigentes"]);
  expect(entries).toEqual([
    { url: known, inCatalog: true },
    { url: "https://web.icetex.gov.co/es/-/beca-nueva", inCatalog: false },
  ]);
});

it("extracts bounded, readable official content without navigation, scripts, styles, or footer boilerplate", () => {
  const page = extractReadableOfficialPage(rentaJovenFixture);

  expect(page.title).toBe("¿Qué es Renta Joven?");
  expect(page.sourceDate).toBeNull();
  expect(page.text).toContain("transferencias monetarias condicionadas");
  expect(page.text).toContain("Tener entre 14 y 28 años.");
  expect(page.text).not.toContain("Menú de Prosperidad Social");
  expect(page.text).not.toContain("Suscríbete al boletín");
  expect(page.text).not.toContain("personalData");
  expect(page.text.length).toBeLessThanOrEqual(2_000);
});

it("extracts a labeled Spanish update date from an official calendar fixture", () => {
  const page = extractReadableOfficialPage(icetexFixture);

  expect(page.sourceDate).toBe("2026-12-04");
  expect(page.text).toContain("IES públicas y privadas hasta 5 SMLMV");
  expect(page.text).not.toContain("console.log");
});

it("ignores invalid published dates instead of normalizing them", () => {
  const page = extractReadableOfficialPage(
    '<meta property="article:modified_time" content="2026-02-31"><main><p>Programa oficial.</p></main>',
  );

  expect(page.sourceDate).toBeNull();
});

it("paces direct page requests and refuses paths disallowed by robots.txt", async () => {
  const requests: string[] = [];
  const delays: number[] = [];
  const candidates = await discoverOfficialPageCandidates(
    async (input) => {
      const url = new URL(String(input));
      requests.push(url.href);
      if (url.pathname === "/robots.txt") {
        return new Response("User-agent: *\nDisallow: /wp-admin/\n", {
          headers: { "content-type": "text/plain" },
        });
      }
      return new Response(url.pathname.endsWith("/renta-joven/")
        ? rentaJovenFixture
        : "<html><title>Renta Ciudadana</title><main><p>Transferencias para hogares.</p></main></html>", {
        headers: { "content-type": "text/html" },
      });
    },
    async (milliseconds) => { delays.push(milliseconds); },
  );

  expect(candidates.map(({ id }) => id)).toEqual(["renta-ciudadana", "renta-joven"]);
  expect(requests).toHaveLength(3);
  expect(delays).toEqual([1_000, 1_000]);
  expect(candidates[1].license).toBe("No se presume licencia");
  expect(candidates[1].evidenceText).toContain("transferencias monetarias condicionadas");

  let pageRequests = 0;
  await expect(discoverOfficialPageCandidates(async (input) => {
    const url = new URL(String(input));
    if (url.pathname === "/robots.txt") {
      return new Response("User-agent: *\nDisallow: /sgpp/transferencias/\n", {
        headers: { "content-type": "text/plain" },
      });
    }
    pageRequests += 1;
    return new Response(rentaJovenFixture, { headers: { "content-type": "text/html" } });
  }, async () => undefined)).rejects.toThrow("Robots.txt no permite");
  expect(pageRequests).toBe(0);
});

it("keeps evergreen benefits in a human-review queue and deduplicates canonical program/edition IDs", () => {
  const duplicate = { ...officialPageReviewCandidates[0], candidateId: "duplicate-copy" };
  const unique = uniqueOfficialPageReviewCandidates([...officialPageReviewCandidates, duplicate]);

  expect(unique).toHaveLength(2);
  expect(unique.map(({ programMode, applicationStatus }) => [programMode, applicationStatus])).toEqual([
    ["evergreen_entitlement", "unknown"],
    ["evergreen_entitlement", "unknown"],
  ]);
  expect(removeCandidatesAlreadyInDiscoveryQueue(unique, [unique[0].sourceUrl])).toEqual([unique[1]]);
  expect(officialProgramLeads).toHaveLength(3);
  expect(officialProgramLeads.map(({ relatedCatalogKey }) => relatedCatalogKey)).toContain(
    "icetex-pregrado-ies-publicas:2027-1",
  );
});

it("keeps one discovery identity per official program page when its text changes", () => {
  const first = {
    id: "renta-joven",
    name: "Renta Joven",
    attribution: "Prosperidad Social",
    license: "No se presume licencia" as const,
    url: "https://prosperidadsocial.gov.co/sgpp/transferencias/renta-joven/",
    evidenceText: "Programa de transferencias para educación.",
    reviewStatus: "official-page-human-review-required" as const,
  };
  const firstItem = discoverySourceItem(first);
  const updatedItem = discoverySourceItem({ ...first, evidenceText: "Programa de transferencias para educación superior." });

  expect(updatedItem.key).toBe(firstItem.key);
  expect(updatedItem.sourceExcerpt).not.toBe(firstItem.sourceExcerpt);
});
