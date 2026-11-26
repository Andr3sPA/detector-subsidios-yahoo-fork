import { z } from "zod";

export const suitSource = {
  datasetId: "48fq-mxnm",
  publisher: "Departamento Administrativo de la Función Pública",
  url: "https://www.datos.gov.co/Funci-n-p-blica/Detalle-de-la-informaci-n-registrada-en-el-SUIT-po/48fq-mxnm",
  license: "https://creativecommons.org/licenses/by-sa/4.0/",
} as const;

const endpoint = "https://www.datos.gov.co/resource/48fq-mxnm.json";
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

const pageOptions = z.object({
  limit: z.number().int().min(1).max(100).default(25),
  offset: z.number().int().min(0).default(0),
});

export async function fetchSuitProcedures(
  options: { limit?: number; offset?: number } = {},
  request: typeof fetch = fetch,
) {
  const { limit, offset } = pageOptions.parse(options);
  const url = new URL(endpoint);
  url.search = new URLSearchParams({
    "$select": fields.join(","),
    "$order": ":id",
    "$limit": String(limit),
    "$offset": String(offset),
  }).toString();

  const appToken = process.env.SOCRATA_APP_TOKEN?.trim();
  const headers = new Headers({ Accept: "application/json" });
  if (appToken) headers.set("X-App-Token", appToken);
  const response = await request(url, {
    headers,
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`SUIT respondió con HTTP ${response.status}.`);

  const rows = z.array(z.unknown()).max(limit).parse(await response.json());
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
    nextOffset: rows.length === limit ? offset + rows.length : null,
  };
}
