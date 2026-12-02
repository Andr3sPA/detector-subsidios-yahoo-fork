import { z } from "zod";
import { fetchSocrataPage, type SocrataPageOptions } from "./socrata";

export const minviviendaHousingSource = {
  datasetId: "h2yr-zfb2",
  publisher: "Ministerio de Vivienda, Ciudad y Territorio",
  url: "https://www.datos.gov.co/Vivienda-Ciudad-y-Territorio/Subsidios-De-Vivienda-Asignados/h2yr-zfb2",
  license: "https://creativecommons.org/licenses/by-sa/4.0/",
} as const;

const text = z.string().trim().min(1);
const integerText = z.union([
  z.string().trim().regex(/^\d+$/).transform((value) => Number(value)),
  z.number().int().nonnegative(),
]).refine((value) => Number.isSafeInteger(value) && value >= 0);
const assignedYear = z.union([
  z.string().trim().regex(/^\d{4}$/).transform((value) => Number(value)),
  z.number().int(),
]).refine((value) => value >= 2003 && value <= 2100, {
  message: "El año de asignación debe estar entre 2003 y 2100.",
});

const row = z.object({
  row_id: text,
  municipio: text,
  c_digo_divipola_municipio: text,
  departamento: text,
  c_digo_divipola_departamento: text,
  a_o_de_asignaci_n: assignedYear,
  estado_de_postulaci_n: text,
  programa: text,
  hogares: integerText,
  valor_asignado: integerText,
});

export async function fetchMinviviendaHousingAssignments(
  options: SocrataPageOptions = {},
  request: typeof fetch = fetch,
) {
  const { rows, nextOffset } = await fetchSocrataPage(
    {
      datasetId: minviviendaHousingSource.datasetId,
      label: "MinVivienda",
      fields: ":id AS row_id,municipio,c_digo_divipola_municipio,departamento,c_digo_divipola_departamento,a_o_de_asignaci_n,estado_de_postulaci_n,programa,hogares,valor_asignado",
    },
    options,
    request,
  );

  const assignments = rows.flatMap((candidate) => {
    const parsed = row.safeParse(candidate);
    if (!parsed.success) return [];
    const item = parsed.data;
    return [{
      rowId: item.row_id,
      municipality: item.municipio,
      municipalityCode: item.c_digo_divipola_municipio,
      department: item.departamento,
      departmentCode: item.c_digo_divipola_departamento,
      assignedYear: item.a_o_de_asignaci_n,
      providerStatus: item.estado_de_postulaci_n,
      program: item.programa,
      households: item.hogares,
      assignedValue: item.valor_asignado,
    }];
  });

  return {
    assignments,
    rejectedCount: rows.length - assignments.length,
    nextOffset,
  };
}
