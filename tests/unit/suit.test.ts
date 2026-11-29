import { expect, it, vi } from "vitest";
import { fetchSuitProcedures } from "../../src/services/sources/suit";

it("solicita una página ordenada y conserva la referencia del trámite", async () => {
  const request = vi.fn<typeof fetch>().mockResolvedValue(Response.json([{
    row_id: "fila-de-prueba",
    n_mero_unico: "123",
    nombre_del_tr_mite_u_otro: " Trámite de prueba ",
    nombre_de_la_entidad: "Entidad",
  }]));
  const result = await fetchSuitProcedures({ limit: 1, offset: 5 }, request);
  const url = request.mock.calls[0][0] as URL;
  expect(url.origin).toBe("https://www.datos.gov.co");
  expect(url.searchParams.get("$order")).toBe(":id");
  expect(url.searchParams.get("$offset")).toBe("5");
  expect(result).toEqual({
    procedures: [{
      rowId: "fila-de-prueba",
      procedureNumber: "123",
      title: "Trámite de prueba",
      entity: "Entidad",
      sourceUpdatedAt: null,
    }],
    rejectedCount: 0,
    nextOffset: 6,
  });
});

it("avanza la página aunque haya filas inválidas", async () => {
  const request = vi.fn<typeof fetch>().mockResolvedValue(Response.json([{}]));
  await expect(fetchSuitProcedures({ limit: 1 }, request)).resolves.toEqual({
    procedures: [], rejectedCount: 1, nextOffset: 1,
  });
});

it("propaga el fallo HTTP y evita solicitar páginas fuera del límite", async () => {
  const request = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 429 }));
  await expect(fetchSuitProcedures({}, request)).rejects.toThrow("HTTP 429");
  await expect(fetchSuitProcedures({ limit: 101 }, request)).rejects.toThrow();
  expect(request).toHaveBeenCalledTimes(3);
});
