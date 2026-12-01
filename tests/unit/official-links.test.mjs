import { expect, it, vi } from "vitest";
import { verifySourceLink } from "../../scripts/verify-source-links.mjs";

const source = { name: "Referencia", url: "https://www.sena.edu.co/empleabilidad/fondo-emprender" };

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
