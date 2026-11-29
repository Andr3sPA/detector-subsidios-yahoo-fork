import { expect, it, vi } from "vitest";
import { fetchMinviviendaHousingAssignments } from "../../src/services/sources/minvivienda";

it("solicita el dataset oficial y normaliza asignaciones de vivienda", async () => {
  const request = vi.fn<typeof fetch>().mockResolvedValue(Response.json([{
    row_id: "fila-de-prueba",
    municipio: "POPAYÁN",
    c_digo_divipola_municipio: "19001",
    departamento: "CAUCA",
    c_digo_divipola_departamento: "19",
    a_o_de_asignaci_n: "2020",
    estado_de_postulaci_n: "Asignados",
    programa: "MI CASA YA",
    hogares: "4",
    valor_asignado: "87780300",
  }]));

  const result = await fetchMinviviendaHousingAssignments({ limit: 1, offset: 5 }, request);
  const url = request.mock.calls[0][0] as URL;

  expect(url.pathname).toBe("/resource/h2yr-zfb2.json");
  expect(url.searchParams.get("$order")).toBe(":id");
  expect(url.searchParams.get("$offset")).toBe("5");
  expect(url.searchParams.get("$select")).not.toMatch(/nombre|cedula|documento|beneficiario/i);
  expect(result).toEqual({
    assignments: [{
      rowId: "fila-de-prueba",
      municipality: "POPAYÁN",
      municipalityCode: "19001",
      department: "CAUCA",
      departmentCode: "19",
      assignedYear: 2020,
      providerStatus: "Asignados",
      program: "MI CASA YA",
      households: 4,
      assignedValue: 87780300,
    }],
    rejectedCount: 0,
    nextOffset: 6,
  });
});

it("rechaza filas incompletas y avanza la página", async () => {
  const request = vi.fn<typeof fetch>().mockResolvedValue(Response.json([{
    row_id: "fila-invalida",
    programa: "MI CASA YA",
  }]));

  await expect(fetchMinviviendaHousingAssignments({ limit: 1 }, request)).resolves.toEqual({
    assignments: [],
    rejectedCount: 1,
    nextOffset: 1,
  });
});

it("propaga errores HTTP sin inventar datos", async () => {
  const request = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 503 }));
  await expect(fetchMinviviendaHousingAssignments({}, request)).rejects.toThrow("HTTP 503");
  expect(request).toHaveBeenCalledTimes(3);
});

it("reintenta una falla transitoria y conserva el resultado exitoso", async () => {
  const request = vi.fn<typeof fetch>()
    .mockResolvedValueOnce(new Response(null, { status: 503, headers: { "Retry-After": "0" } }))
    .mockResolvedValueOnce(Response.json([{
      row_id: "fila-reanudada",
      municipio: "POPAYÁN",
      c_digo_divipola_municipio: "19001",
      departamento: "CAUCA",
      c_digo_divipola_departamento: "19",
      a_o_de_asignaci_n: "2020",
      estado_de_postulaci_n: "Asignados",
      programa: "MI CASA YA",
      hogares: "1",
      valor_asignado: "87780300",
    }]));

  await expect(fetchMinviviendaHousingAssignments({ limit: 1 }, request)).resolves.toMatchObject({
    assignments: [{ rowId: "fila-reanudada" }],
    rejectedCount: 0,
  });
  expect(request).toHaveBeenCalledTimes(2);
});
