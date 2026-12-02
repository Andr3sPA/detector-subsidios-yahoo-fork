import { sql, type SQL } from "drizzle-orm";
import { suitSource } from "../services/sources/suit";

type SqlExecutor = { execute: (query: SQL) => PromiseLike<unknown> };

export type SuitProcedure = {
  rowId: string;
  procedureNumber: string;
  title: string;
  entity: string;
  sourceUpdatedAt: string | null;
};

function isRow(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function resultRows(result: unknown): Record<string, unknown>[] {
  if (Array.isArray(result)) return result.filter(isRow);
  if (isRow(result) && Array.isArray(result.rows)) return result.rows.filter(isRow);
  throw new Error("La base de datos devolvió un resultado inesperado al registrar SUIT.");
}

export async function registerSuitSource(db: SqlExecutor) {
  const result = await db.execute(sql`
    with entity as (
      insert into government_entities (name, slug, official_url)
      values (
        ${suitSource.publisher},
        'departamento-administrativo-funcion-publica',
        ${suitSource.url}
      )
      on conflict (slug) do update set slug = excluded.slug
      returning id
    ), registered_source as (
      insert into data_sources (entity_id, canonical_url, format, license, last_verified_at)
      select id, ${suitSource.url}, 'soda', ${suitSource.license}, null
      from entity
      on conflict (canonical_url) do update set
        format = excluded.format,
        license = excluded.license
      where data_sources.entity_id = excluded.entity_id
      returning id
    )
    select id from registered_source
  `);
  const [source] = resultRows(result);
  const sourceId = Number(source?.id);
  if (!Number.isSafeInteger(sourceId) || sourceId < 1) {
    throw new Error("No se pudo registrar la fuente SODA licenciada de SUIT.");
  }
  return sourceId;
}

export async function upsertSuitProcedureRecords(
  db: SqlExecutor,
  input: {
    sourceId: number;
    procedures: SuitProcedure[];
    verifiedAt: Date;
  },
) {
  if (!Number.isSafeInteger(input.sourceId) || input.sourceId < 1) {
    throw new Error("El identificador de fuente debe ser un entero positivo.");
  }
  if (!Number.isFinite(input.verifiedAt.getTime())) {
    throw new Error("La fecha de verificación de SUIT no es válida.");
  }
  const values = input.procedures.map((procedure) => sql`(
    ${input.sourceId},
    ${procedure.procedureNumber},
    ${procedure.rowId},
    ${procedure.title},
    ${procedure.entity},
    ${procedure.sourceUpdatedAt},
    ${input.verifiedAt.toISOString()}::timestamptz
  )`);
  if (values.length > 0) {
    await db.execute(sql`
      insert into suit_procedure_records (
        source_id, procedure_number, external_id, title, entity,
        source_updated_at, verified_at
      ) values ${sql.join(values, sql`, `)}
      on conflict (source_id, procedure_number) do update set
        external_id = excluded.external_id,
        title = excluded.title,
        entity = excluded.entity,
        source_updated_at = excluded.source_updated_at,
        verified_at = greatest(
          suit_procedure_records.verified_at,
          excluded.verified_at
        )
    `);
  }
  const updatedSource = await db.execute(sql`
    update data_sources
    set last_verified_at = greatest(last_verified_at, ${input.verifiedAt.toISOString()}::timestamptz)
    where id = ${input.sourceId}
    returning id
  `);
  if (resultRows(updatedSource).length !== 1) {
    throw new Error("No se actualizó la verificación de la fuente SUIT.");
  }
  return input.procedures.length;
}
