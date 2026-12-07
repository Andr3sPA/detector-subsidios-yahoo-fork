import { getTableColumns, getTableName, sql, type SQL } from "drizzle-orm";
import { connectDatabase } from "../src/db";
import {
  dataSources,
  governmentEntities,
  programRoundCoverageVersions,
  programRoundFinancingVersions,
  programRoundRequirementVersions,
  programRoundStatusObservations,
  programRoundVersions,
  programRounds,
  programs,
  sourceMonitorReviews,
  sourceMonitorState,
} from "../src/db/schema";
import { hasPublishedProgramRounds } from "../src/repositories/program-rounds";

const catalogTables = [
  ["0000", governmentEntities],
  ["0000", dataSources],
  ["0000", programs],
  ["0001", programRounds],
] as const;

const historyTables = [
  ["0007", programRoundVersions],
  ["0008", programRoundCoverageVersions],
  ["0009", programRoundFinancingVersions],
  ["0010", programRoundRequirementVersions],
  ["0016", sourceMonitorState],
  ["0017", programRoundStatusObservations],
  ["0018", sourceMonitorReviews],
] as const;

type RoundHistoryCheckRow = {
  migration: string;
  relation_name: string;
  readable: boolean | null;
  missing_columns: string | null;
};

type RoundHistoryQueryExecutor = (query: SQL) => Promise<unknown>;

function isRoundHistoryCheckResult(value: unknown): value is { rows: RoundHistoryCheckRow[] } {
  if (typeof value !== "object" || value === null || !("rows" in value) || !Array.isArray(value.rows)) {
    return false;
  }
  return value.rows.every((row: unknown) =>
    typeof row === "object" && row !== null
      && "migration" in row && typeof row.migration === "string"
      && "relation_name" in row && typeof row.relation_name === "string"
      && "readable" in row && (typeof row.readable === "boolean" || row.readable === null)
      && "missing_columns" in row && (typeof row.missing_columns === "string" || row.missing_columns === null));
}

export async function checkRoundHistory(
  includeCatalog: boolean,
  execute?: RoundHistoryQueryExecutor,
) {
  const database = execute ? undefined : connectDatabase();
  const runQuery = execute ?? ((query: SQL) => {
    if (!database) throw new Error("No se pudo inicializar la conexión del preflight.");
    return database.execute(query);
  });
  const selectedTables = includeCatalog ? [...catalogTables, ...historyTables] : historyTables;
  const tables = selectedTables.map(([migration, table]) => {
    const columns = Object.values(getTableColumns(table)).map(({ name }) => sql`${name}`);
    return sql`(${migration}::text, ${getTableName(table)}::text, ARRAY[${sql.join(columns, sql`, `)}]::text[])`;
  });
  const result = await runQuery(sql`
    SELECT migration, relation_name, has_table_privilege(relation_id, 'SELECT') AS readable,
      (SELECT string_agg(expected.column_name, ', ' ORDER BY expected.column_name)
       FROM unnest(expected_columns) AS expected(column_name)
       WHERE NOT EXISTS (
         SELECT 1 FROM pg_catalog.pg_attribute
         WHERE attrelid = relation_id AND attname = expected.column_name
           AND attnum > 0 AND NOT attisdropped
       )) AS missing_columns
    FROM (VALUES ${sql.join(tables, sql`, `)}) AS expected_tables(migration, relation_name, expected_columns)
    CROSS JOIN LATERAL (SELECT to_regclass(relation_name) AS relation_id) AS relation
    ORDER BY migration, relation_name
  `);
  if (!isRoundHistoryCheckResult(result)) {
    throw new Error("La consulta del preflight devolvió un resultado con formato inesperado.");
  }
  const { rows } = result;

  for (const { migration, relation_name, readable, missing_columns } of rows) {
    const state = readable === null ? "tabla ausente"
      : missing_columns ? `faltan columnas (${missing_columns})`
        : readable ? "lectura disponible" : "sin permiso SELECT";
    console.log(`${migration} ${relation_name} · ${state}`);
  }

  if (rows.some(({ readable, missing_columns }) => readable !== true || missing_columns)) process.exitCode = 1;

  const catalogReady = includeCatalog && catalogTables.every(([, table]) => rows.some(
    ({ relation_name, readable, missing_columns }) =>
      relation_name === getTableName(table) && readable === true && !missing_columns,
  ));
  if (catalogReady) {
    if (!database) throw new Error("La comprobación de catálogo requiere una conexión de base de datos.");
    if (await hasPublishedProgramRounds(database, new Date())) {
      console.log("Catálogo · hay convocatorias publicadas.");
    } else {
      console.error("Catálogo · aún no hay convocatorias con fecha de publicación hasta hoy en Colombia.");
      process.exitCode = 1;
    }
  }
}
