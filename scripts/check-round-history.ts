import { loadEnvConfig } from "@next/env";
import { getTableColumns, getTableName, lte, sql } from "drizzle-orm";
import { connectDatabase } from "../src/db";
import {
  dataSources,
  governmentEntities,
  programRoundCoverageVersions,
  programRoundFinancingVersions,
  programRoundRequirementVersions,
  programRoundVersions,
  programRounds,
  programs,
} from "../src/db/schema";
import { colombianDay } from "../src/services/round-display";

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
] as const;

async function main() {
  loadEnvConfig(process.cwd());
  const includeCatalog = process.argv.includes("--include-catalog");
  const selectedTables = includeCatalog ? [...catalogTables, ...historyTables] : historyTables;
  const tables = selectedTables.map(([migration, table]) => {
    const columns = Object.values(getTableColumns(table)).map(({ name }) => sql`${name}`);
    return sql`(${migration}::text, ${getTableName(table)}::text, ARRAY[${sql.join(columns, sql`, `)}]::text[])`;
  });
  const db = connectDatabase();
  const { rows } = await db.execute<{
    migration: string;
    relation_name: string;
    readable: boolean | null;
    missing_columns: string | null;
  }>(sql`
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
    const [published] = await db.select({ edition: programRounds.edition }).from(programRounds)
      .where(lte(programRounds.publishedOn, colombianDay(new Date())))
      .limit(1);
    if (published) {
      console.log("Catálogo · hay convocatorias publicadas.");
    } else {
      console.error("Catálogo · aún no hay convocatorias con fecha de publicación hasta hoy en Colombia.");
      process.exitCode = 1;
    }
  }
}

main().catch(() => {
  console.error("No se pudo comprobar el esquema. Revisa DATABASE_URL y la conexión a PostgreSQL.");
  process.exitCode = 1;
});
