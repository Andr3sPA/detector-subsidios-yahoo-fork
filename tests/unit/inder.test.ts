import { expect, it, vi } from "vitest";
import { fetchInderOffers } from "../../src/services/sources/inder";

const row = {
  row_id: "row-example",
  id: "123",
  nombre_oferta: "2026-00004",
  nombre_proyecto: "Proyecto de prueba",
  fecha_inicial: "2026-01-07T00:00:00.000",
  fecha_final: "2026-12-31T00:00:00.000",
  estado: "Activo",
};

it("mantiene fechas de actividad y estado del proveedor sin incluir contactos", async () => {
  const request = vi.fn<typeof fetch>().mockResolvedValue(Response.json([{
    ...row, formador: "Contacto de prueba",
  }]));
  const result = await fetchInderOffers({ limit: 1 }, request);
  const url = request.mock.calls[0][0] as URL;
  expect(url.pathname).toBe("/resource/kvs2-zsr7.json");
  expect(url.searchParams.get("$select")).not.toMatch(/formador|gestor_territorial/);
  expect(result).toEqual({
    offers: [{
      rowId: "row-example", offerId: "123", offerCode: "2026-00004",
      project: "Proyecto de prueba", strategy: null, activityStartsOn: "2026-01-07",
      activityEndsOn: "2026-12-31", providerStatus: "Activo", discipline: null, comuna: null,
    }],
    rejectedCount: 0, nextOffset: 1,
  });
});

it("rechaza un intervalo invertido y avanza la página", async () => {
  const request = vi.fn<typeof fetch>().mockResolvedValue(Response.json([{
    ...row, fecha_final: "2025-12-31T00:00:00.000",
  }]));
  await expect(fetchInderOffers({ limit: 1 }, request)).resolves.toEqual({
    offers: [], rejectedCount: 1, nextOffset: 1,
  });
});

it("no reintenta respuestas permanentes como HTTP 404", async () => {
  const request = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 404 }));
  await expect(fetchInderOffers({ limit: 1 }, request)).rejects.toThrow("HTTP 404");
  expect(request).toHaveBeenCalledTimes(1);
});
