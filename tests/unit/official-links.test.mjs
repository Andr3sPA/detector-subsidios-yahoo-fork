import { expect, it, vi } from "vitest";
import { verifySourceLink } from "../../scripts/verify-source-links.mjs";

const source = { name: "Referencia", url: "https://www.sena.edu.co/empleabilidad/fondo-emprender" };
const metaSource = { name: "Vivienda Meta", url: "https://vivienda.meta.gov.co/" };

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
  ];
  for (const url of rejected) {
    await expect(verifySourceLink({ name: "Destino rechazado", url }, request)).rejects.toThrow();
  }
  expect(request).toHaveBeenCalledTimes(2);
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
