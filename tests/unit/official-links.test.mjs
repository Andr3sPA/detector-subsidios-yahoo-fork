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
