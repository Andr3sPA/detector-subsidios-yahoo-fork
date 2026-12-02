import { sql, type SQL } from "drizzle-orm";
import { minviviendaHousingSource } from "../services/sources/minvivienda";

type SqlExecutor = { execute: (query: SQL) => PromiseLike<unknown> };

export type MinviviendaHousingAssignment = {
  rowId: string;
  municipality: string;
  municipalityCode: string;
  department: string;
  departmentCode: string;
  assignedYear: number;
  providerStatus: string;
  program: string;
  households: number;
  assignedValue: number;
};

function resultRows(result: unknown): Record<string, unknown>[] {
  if (Array.isArray(result)) return result.filter(isRow);
  if (isRow(result) && Array.isArray(result.rows)) return result.rows.filter(isRow);
  throw new Error("La base de datos devolvió un resultado inesperado al registrar MinVivienda.");
}

function isRow(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export async function registerMinviviendaHousingSource(
  db: SqlExecutor,
) {
  const result = await db.execute(sql`
    with entity as (
      insert into government_entities (name, slug, official_url)
      values (
        'Ministerio de Vivienda, Ciudad y Territorio',
        'ministerio-vivienda-ciudad-territorio',
        ${minviviendaHousingSource.url}
      )
      on conflict (slug) do update set slug = excluded.slug
      returning id
    ), registered_source as (
      insert into data_sources (entity_id, canonical_url, format, license, last_verified_at)
      select id, ${minviviendaHousingSource.url}, 'soda', ${minviviendaHousingSource.license}, null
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
    throw new Error("No se pudo registrar la fuente SODA licenciada de MinVivienda.");
  }
  return sourceId;
}

export async function upsertMinviviendaHousingAssignments(
  db: SqlExecutor,
  input: {
    sourceId: number;
    assignments: MinviviendaHousingAssignment[];
    verifiedAt: Date;
  },
) {
  if (!Number.isSafeInteger(input.sourceId) || input.sourceId < 1) {
    throw new Error("El identificador de fuente debe ser un entero positivo.");
  }
  if (!Number.isFinite(input.verifiedAt.getTime())) {
    throw new Error("La fecha de verificación de MinVivienda no es válida.");
  }
  const values = input.assignments.map((assignment) => sql`(
    ${input.sourceId}::integer,
    ${assignment.rowId},
    ${assignment.municipality},
    ${assignment.municipalityCode},
    ${assignment.department},
    ${assignment.departmentCode},
    ${assignment.assignedYear}::integer,
    ${assignment.providerStatus},
    ${assignment.program},
    ${assignment.households}::bigint,
    ${assignment.assignedValue}::bigint,
    ${input.verifiedAt.toISOString()}::timestamptz
  )`);
  if (values.length > 0) {
    await db.execute(sql`
      with incoming (
        source_id, external_id, municipality, municipality_code, department,
        department_code, assigned_year, provider_status, program, households,
        assigned_value, verified_at
      ) as (values ${sql.join(values, sql`, `)}),
      changes as (
        select incoming.*,
          case when existing.external_id is null then 'new' else 'changed' end as change_type
        from incoming
        left join minvivienda_assignment_records existing
          on existing.source_id = incoming.source_id
          and existing.external_id = incoming.external_id
        where existing.external_id is null
          or existing.municipality is distinct from incoming.municipality
          or existing.municipality_code is distinct from incoming.municipality_code
          or existing.department is distinct from incoming.department
          or existing.department_code is distinct from incoming.department_code
          or existing.assigned_year is distinct from incoming.assigned_year
          or existing.provider_status is distinct from incoming.provider_status
          or existing.program is distinct from incoming.program
          or existing.households is distinct from incoming.households
          or existing.assigned_value is distinct from incoming.assigned_value
      ),
      logged_changes as (
        insert into source_record_versions (
          source_id, external_id, change_type, verified_at, snapshot
        )
        select source_id, external_id, change_type, verified_at,
          jsonb_build_object(
            'municipality', municipality,
            'municipalityCode', municipality_code,
            'department', department,
            'departmentCode', department_code,
            'assignedYear', assigned_year,
            'providerStatus', provider_status,
            'program', program,
            'households', households,
            'assignedValue', assigned_value
          )
        from changes
        on conflict (source_id, external_id, verified_at) do nothing
        returning id
      ),
      upserted as (
        insert into minvivienda_assignment_records (
          source_id, external_id, municipality, municipality_code, department,
          department_code, assigned_year, provider_status, program, households,
          assigned_value, verified_at
        )
        select source_id, external_id, municipality, municipality_code, department,
          department_code, assigned_year, provider_status, program, households,
          assigned_value, verified_at
        from incoming
        on conflict (source_id, external_id) do update set
          municipality = excluded.municipality,
          municipality_code = excluded.municipality_code,
          department = excluded.department,
          department_code = excluded.department_code,
          assigned_year = excluded.assigned_year,
          provider_status = excluded.provider_status,
          program = excluded.program,
          households = excluded.households,
          assigned_value = excluded.assigned_value,
          verified_at = greatest(
            minvivienda_assignment_records.verified_at,
            excluded.verified_at
          )
        returning external_id
      )
      select count(*) from logged_changes
    `);
  }
  const updatedSource = await db.execute(sql`
    update data_sources
    set last_verified_at = greatest(last_verified_at, ${input.verifiedAt.toISOString()}::timestamptz)
    where id = ${input.sourceId}
    returning id
  `);
  if (resultRows(updatedSource).length !== 1) {
    throw new Error("No se actualizó la verificación de la fuente MinVivienda.");
  }
  return input.assignments.length;
}
