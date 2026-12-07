import { expect, it, vi } from "vitest";
import { readFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { OfficialSourceLink } from "../../src/components/official-source-link.tsx";
import { verifySourceLink } from "../../scripts/verify-source-links.mjs";
import { officialLink } from "../../src/services/round-display.ts";

const source = { name: "Referencia", url: "https://www.sena.edu.co/empleabilidad/fondo-emprender" };
const metaSource = { name: "Vivienda Meta", url: "https://vivienda.meta.gov.co/" };

it("muestra el destino y el aviso de verificacion a quien visita los enlaces externos", () => {
  const html = renderToStaticMarkup(createElement(
    OfficialSourceLink,
    { href: "https://www.sena.edu.co/empleabilidad/fondo-emprender" },
    "Ver fuente oficial",
  ));
  expect(html).toContain("Destino externo: www.sena.edu.co");
  expect(html).toContain("No verificado automáticamente");
  expect(officialLink("https://www.sena.edu.co:8443/path")).toBeNull();
  expect(officialLink("http://www.sena.edu.co/path")).toBeNull();
});

it("mantiene cada enlace publicado en Fuentes dentro del allowlist del verificador", async () => {
  const registryUrl = new URL("../../src/services/sources/official-program-links.json", import.meta.url);
  const registry = JSON.parse(await readFile(registryUrl, "utf8"));
  const registryUrls = new Set(registry.map(({ url }) => url));
  const publicLinkFiles = [
    "../../src/repositories/atenea-pilot.ts",
    "../../src/repositories/sena-pilot.ts",
    "../../src/repositories/prosperidad-pilot.ts",
    "../../src/repositories/meta-housing.ts",
    "../../src/repositories/sapiencia-pilot.ts",
    "../../src/repositories/icetex-pilot.ts",
    "../../src/services/round-facts.ts",
    "../../src/services/sources/prosperidad-telas.ts",
  ];
  for (const file of publicLinkFiles) {
    const sourceText = await readFile(new URL(file, import.meta.url), "utf8");
    for (const [, url] of sourceText.matchAll(/\b(?:sourceUrl|applicationUrl|officialStatusSourceUrl):\s*"([^"]+)"/g)) {
      expect(registryUrls.has(url), `Missing UI destination from registry: ${url}`).toBe(true);
    }
  }

  for (const reference of registry) {
    const request = vi.fn().mockResolvedValue(new Response(null, {
      status: 200,
      headers: { "content-type": reference.contentType ?? "text/html" },
    }));
    await expect(verifySourceLink(reference, request)).resolves.toMatchObject({ reachable: true });
    expect(request).toHaveBeenCalledOnce();
  }
});

it("confirma acceso a HTML sin seguir redirecciones", async () => {
  const request = vi.fn().mockResolvedValue(new Response(null, {
    status: 200,
    headers: { "content-type": "text/html; charset=utf-8" },
  }));
  await expect(verifySourceLink(source, request)).resolves.toEqual({
    name: "Referencia", status: 200, reachable: true,
  });
  expect(request).toHaveBeenCalledWith(new URL(source.url), expect.objectContaining({
    method: "HEAD", redirect: "manual",
  }));
});

it("rechaza destinos fuera de la lista y deja las redirecciones para revisión", async () => {
  const request = vi.fn().mockResolvedValue(new Response(null, {
    status: 302, headers: { location: "https://example.org" },
  }));
  await expect(verifySourceLink({ ...source, url: "https://example.org" }, request)).rejects.toThrow();
  await expect(verifySourceLink(source, request)).resolves.toMatchObject({ status: 302, reachable: false });
  expect(request).toHaveBeenCalledTimes(1);
});

it("admite únicamente los hosts oficiales registrados de forma exacta", async () => {
  const request = vi.fn().mockResolvedValue(new Response(null, {
    status: 200,
    headers: { "content-type": "text/html" },
  }));
  const admitted = [
    "https://www.agenciaatenea.gov.co/convocatorias/talento-capital-formacion-101",
    "https://vivienda.meta.gov.co/",
    "https://historico.sena.edu.co/es-co/trabajo/convocatoria.pdf",
    "https://www.fondoemprender.com/SitePages/convocatoria.aspx",
    "https://prosperidadsocial.gov.co/Noticias/prosperidad-social-abre-convocatoria-para-que-organizaciones-de-la-economia-popular-reciban-telas-como-insumos-productivos/",
    "https://prosperidadsocial.gov.co/postulaciones-a-la-convocatoria-de-entrega-de-telas/",
    "https://devx.meta.gov.co/media/resolucion.pdf",
    "https://sapiencia.gov.co/convocatoria/",
    "https://web.icetex.gov.co/calendario-de-pregrado",
    "https://web.icetex.gov.co/es/-/tu-pagas-el-30",
    "https://web.icetex.gov.co/es/-/plan-progresivo-mediano-plazo-linea-tu-eliges-el-40",
  ];

  for (const url of admitted) {
    await expect(verifySourceLink({ name: "Fuente oficial", url }, request)).resolves.toMatchObject({
      status: 200,
      reachable: true,
    });
  }

  const rejected = [
    "https://agenciaatenea.gov.co/convocatorias/talento-capital-formacion-101",
    "https://sub.vivienda.meta.gov.co/",
    "https://vivienda.meta.gov.co.evil.example/",
    "https://www.fondoemprender.com.evil.example/",
  ];
  for (const url of rejected) {
    await expect(verifySourceLink({ name: "Destino rechazado", url }, request)).rejects.toThrow();
  }
  expect(request).toHaveBeenCalledTimes(admitted.length);
});

it("rechaza respuestas que no sean HTML y reconoce el tipo sin distinguir mayusculas", async () => {
  const nonHtml = vi.fn().mockResolvedValue(new Response(null, {
    status: 200,
    headers: { "content-type": "application/pdf" },
  }));
  await expect(verifySourceLink(source, nonHtml)).resolves.toMatchObject({ reachable: false });

  const html = vi.fn().mockResolvedValue(new Response(null, {
    status: 200,
    headers: { "content-type": "Text/HTML; charset=utf-8" },
  }));
  await expect(verifySourceLink(source, html)).resolves.toMatchObject({ reachable: true });
});

it("acepta PDF solo cuando el registro declara ese tipo de contenido", async () => {
  const pdfUrl = "https://historico.sena.edu.co/es-co/trabajo/convocatoria.pdf";
  const pdfResponse = vi.fn().mockResolvedValue(new Response(null, {
    status: 200,
    headers: { "content-type": "Application/PDF" },
  }));
  await expect(verifySourceLink({ name: "PDF SENA", url: pdfUrl, contentType: "application/pdf" }, pdfResponse))
    .resolves.toMatchObject({ reachable: true });
  await expect(verifySourceLink({ name: "PDF sin tipo declarado", url: pdfUrl }, pdfResponse))
    .resolves.toMatchObject({ reachable: false });
  await expect(verifySourceLink({
    name: "Tipo arbitrario",
    url: pdfUrl,
    contentType: "application/octet-stream",
  }, pdfResponse)).rejects.toThrow();
});

it("aplica un timeout de 12 segundos por solicitud", async () => {
  const timeout = vi.spyOn(AbortSignal, "timeout");
  try {
    const request = vi.fn().mockResolvedValue(new Response(null, {
      status: 200,
      headers: { "content-type": "text/html" },
    }));
    await verifySourceLink(source, request);
    expect(timeout).toHaveBeenCalledWith(12_000);
  } finally {
    timeout.mockRestore();
  }
});

it("rechaza puertos, credenciales, query y hash sin emitir la solicitud", async () => {
  const request = vi.fn();
  const rejected = [
    "https://www.sena.edu.co:8443/empleabilidad/fondo-emprender",
    "https://usuario@www.sena.edu.co/empleabilidad/fondo-emprender",
    "https://:clave@www.sena.edu.co/empleabilidad/fondo-emprender",
    "https://www.sena.edu.co/empleabilidad/fondo-emprender?pagina=1",
    "https://www.sena.edu.co/empleabilidad/fondo-emprender#detalle",
  ];

  for (const url of rejected) {
    await expect(verifySourceLink({ name: "URL insegura", url }, request)).rejects.toThrow();
  }
  expect(request).not.toHaveBeenCalled();
});

it("reintenta Vivienda Meta con GET solo ante HEAD 500 y cancela el body", async () => {
  const cancelBody = vi.fn();
  const fallback = new Response(new ReadableStream({ cancel: cancelBody }), {
    status: 200,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
  const request = vi.fn()
    .mockResolvedValueOnce(new Response(null, { status: 500 }))
    .mockResolvedValueOnce(fallback);

  await expect(verifySourceLink(metaSource, request)).resolves.toEqual({
    name: "Vivienda Meta", status: 200, reachable: true,
  });
  expect(request).toHaveBeenNthCalledWith(1, new URL(metaSource.url), expect.objectContaining({
    method: "HEAD", redirect: "manual",
  }));
  expect(request).toHaveBeenNthCalledWith(2, new URL(metaSource.url), expect.objectContaining({
    method: "GET", redirect: "manual",
  }));
  expect(cancelBody).toHaveBeenCalledOnce();
});

it("no sigue ni acepta una redirección GET de Vivienda Meta", async () => {
  const cancelBody = vi.fn();
  const redirect = new Response(new ReadableStream({ cancel: cancelBody }), {
    status: 302,
    headers: { location: "https://example.org/", "content-type": "text/html" },
  });
  const request = vi.fn()
    .mockResolvedValueOnce(new Response(null, { status: 500 }))
    .mockResolvedValueOnce(redirect);

  await expect(verifySourceLink(metaSource, request)).resolves.toEqual({
    name: "Vivienda Meta", status: 302, reachable: false,
  });
  expect(request).toHaveBeenNthCalledWith(2, new URL(metaSource.url), expect.objectContaining({
    method: "GET", redirect: "manual",
  }));
  expect(request).toHaveBeenCalledTimes(2);
  expect(cancelBody).toHaveBeenCalledOnce();
});

it("limita el fallback PDF a GET sin redirecciones y cancela el body", async () => {
  const cancelBody = vi.fn();
  const fallback = new Response(new ReadableStream({ cancel: cancelBody }), {
    status: 200,
    headers: { "content-type": "application/pdf" },
  });
  const request = vi.fn()
    .mockResolvedValueOnce(new Response(null, { status: 500 }))
    .mockResolvedValueOnce(fallback);
  const resolution = {
    name: "Resolución Meta",
    url: "https://devx.meta.gov.co/media/resolucion.pdf",
    contentType: "application/pdf",
  };

  await expect(verifySourceLink(resolution, request)).resolves.toMatchObject({
    status: 200,
    reachable: true,
  });
  expect(request).toHaveBeenNthCalledWith(2, new URL(resolution.url), expect.objectContaining({
    method: "GET",
    redirect: "manual",
  }));
  expect(request).toHaveBeenCalledTimes(2);
  expect(cancelBody).toHaveBeenCalledOnce();
});

it("marca no alcanzables los errores y estados no exitosos del fallback GET", async () => {
  const requestError = vi.fn()
    .mockResolvedValueOnce(new Response(null, { status: 500 }))
    .mockRejectedValueOnce(new Error("network error"));
  await expect(verifySourceLink(metaSource, requestError)).resolves.toEqual({
    name: "Vivienda Meta", status: null, reachable: false,
  });

  const nonSuccess = vi.fn()
    .mockResolvedValueOnce(new Response(null, { status: 500 }))
    .mockResolvedValueOnce(new Response(null, {
      status: 503,
      headers: { "content-type": "text/html" },
    }));
  await expect(verifySourceLink(metaSource, nonSuccess)).resolves.toEqual({
    name: "Vivienda Meta", status: 503, reachable: false,
  });
});

it("no habilita el fallback GET para otros hosts oficiales", async () => {
  const request = vi.fn().mockResolvedValue(new Response(null, { status: 500 }));
  await expect(verifySourceLink(source, request)).resolves.toEqual({
    name: "Referencia", status: 500, reachable: false,
  });
  expect(request).toHaveBeenCalledTimes(1);
  expect(request).toHaveBeenCalledWith(new URL(source.url), expect.objectContaining({
    method: "HEAD", redirect: "manual",
  }));
});
