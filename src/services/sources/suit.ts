import { z } from "zod";
import { fetchSocrataPage, type SocrataPageOptions } from "./socrata";

export const suitSource = {
  datasetId: "48fq-mxnm",
  publisher: "Departamento Administrativo de la Función Pública",
  url: "https://www.datos.gov.co/Funci-n-p-blica/Detalle-de-la-informaci-n-registrada-en-el-SUIT-po/48fq-mxnm",
  license: "https://creativecommons.org/licenses/by-sa/4.0/",
} as const;

const fields = [
  ":id AS row_id", "n_mero_unico", "nombre_del_tr_mite_u_otro",
  "nombre_de_la_entidad", "fecha_de_actualizaci_n",
];

const row = z.object({
  row_id: z.string().min(1),
  n_mero_unico: z.string().trim().min(1),
  nombre_del_tr_mite_u_otro: z.string().trim().min(1),
  nombre_de_la_entidad: z.string().trim().min(1),
  fecha_de_actualizaci_n: z.string().trim().min(1).optional(),
});

export async function fetchSuitProcedures(
  options: SocrataPageOptions = {},
  request: typeof fetch = fetch,
) {
  const { rows, nextOffset } = await fetchSocrataPage(
    { datasetId: suitSource.datasetId, label: "SUIT", fields: fields.join(",") }, options, request,
  );
  const procedures = rows.flatMap((candidate) => {
    const result = row.safeParse(candidate);
    if (!result.success) return [];
    return [{
      rowId: result.data.row_id,
      procedureNumber: result.data.n_mero_unico,
      title: result.data.nombre_del_tr_mite_u_otro,
      entity: result.data.nombre_de_la_entidad,
      sourceUpdatedAt: result.data.fecha_de_actualizaci_n ?? null,
    }];
  });
  return {
    procedures,
    rejectedCount: rows.length - procedures.length,
    nextOffset,
  };
}
