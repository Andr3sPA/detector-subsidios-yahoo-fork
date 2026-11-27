import { z } from "zod";
import { fetchSocrataPage, type SocrataPageOptions } from "./socrata";

export const inderSource = {
  datasetId: "kvs2-zsr7",
  publisher: "Instituto de Deportes y Recreación de Medellín, Antioquia",
  url: "https://www.datos.gov.co/d/kvs2-zsr7",
  license: "https://creativecommons.org/licenses/by-sa/4.0/",
} as const;

const text = z.string().trim().min(1);
const localDate = z.iso.datetime({ local: true }).transform((value) => value.slice(0, 10));
const row = z.object({
  row_id: text,
  id: text,
  nombre_oferta: text,
  nombre_proyecto: text,
  nombre_estrategia: text.optional(),
  fecha_inicial: localDate.optional(),
  fecha_final: localDate.optional(),
  estado: text.optional(),
  disciplina: text.optional(),
  nombre_comuna: text.optional(),
});
export async function fetchInderOffers(
  options: SocrataPageOptions = {},
  request: typeof fetch = fetch,
) {
  const { rows, nextOffset } = await fetchSocrataPage(
    { datasetId: inderSource.datasetId, label: "INDER", fields: ":id AS row_id,id,nombre_oferta,nombre_proyecto,nombre_estrategia,fecha_inicial,fecha_final,estado,disciplina,nombre_comuna" }, options, request,
  );

  const offers = rows.flatMap((candidate) => {
    const parsed = row.safeParse(candidate);
    if (!parsed.success) return [];
    const item = parsed.data;
    if (item.fecha_inicial && item.fecha_final && item.fecha_final < item.fecha_inicial) return [];

    return [{
      rowId: item.row_id,
      offerId: item.id,
      offerCode: item.nombre_oferta,
      project: item.nombre_proyecto,
      strategy: item.nombre_estrategia ?? null,
      activityStartsOn: item.fecha_inicial ?? null,
      activityEndsOn: item.fecha_final ?? null,
      providerStatus: item.estado ?? null,
      discipline: item.disciplina ?? null,
      comuna: item.nombre_comuna ?? null,
    }];
  });
  return {
    offers,
    rejectedCount: rows.length - offers.length,
    nextOffset,
  };
}
