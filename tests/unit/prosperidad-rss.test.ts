import { readFile } from "node:fs/promises";
import { expect, it, vi } from "vitest";
import {
  fetchProsperidadSocialRss,
  parseProsperidadSocialRss,
  prosperidadSocialFeedUrl,
} from "../../src/services/sources/prosperidad-rss";

const fixture = await readFile(new URL("../fixtures/prosperidad-social-rss.xml", import.meta.url), "utf8");

it("muestra solo URL, fecha y señal cautelosa, sin texto editorial", () => {
  const result = parseProsperidadSocialRss(fixture);

  expect(result).toEqual({
    candidates: [
      {
        url: "https://prosperidadsocial.gov.co/noticias/ejemplo/?a=1&b=2",
        publishedAt: "2026-12-02T12:00:00.000Z",
        reviewSignal: "unclassified",
        reviewStatus: "human-review-required",
      },
      {
        url: "https://www.prosperidadsocial.gov.co/noticias/pagos/",
        publishedAt: "2026-12-01T12:00:00.000Z",
        reviewSignal: "likely-payment-or-service-notice",
        reviewStatus: "human-review-required",
      },
    ],
    skippedItems: 1,
  });
  expect(JSON.stringify(result)).not.toContain("Consulta de pagos");
  expect(JSON.stringify(result)).not.toContain("Noticia de convocatoria ficticia");
});

it("rechaza DTD y entidades externas en vez de resolverlas", () => {
  expect(() => parseProsperidadSocialRss(
    '<!DOCTYPE rss [<!ENTITY x SYSTEM "file:///secret">]><rss><channel/></rss>',
  )).toThrow("declaraciones XML no admitidas");
});

it("hace una sola solicitud al feed allowlisted y exige RSS XML", async () => {
  const request = vi.fn<typeof fetch>().mockResolvedValue(new Response(fixture, {
    headers: { "content-type": "application/rss+xml; charset=utf-8" },
  }));
  await expect(fetchProsperidadSocialRss(request)).resolves.toMatchObject({ candidates: expect.any(Array) });
  expect(request).toHaveBeenCalledTimes(1);
  expect(request).toHaveBeenCalledWith(prosperidadSocialFeedUrl, expect.objectContaining({
    method: "GET",
    redirect: "error",
  }));
});

it("propaga 403 sin reintentar ni continuar la descarga", async () => {
  const request = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 403 }));
  await expect(fetchProsperidadSocialRss(request)).rejects.toThrow("HTTP 403");
  expect(request).toHaveBeenCalledTimes(1);
});
