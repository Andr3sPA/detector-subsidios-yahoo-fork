import { loadEnvConfig } from "@next/env";
import { sql } from "drizzle-orm";
import { connectDatabase } from "../src/db";

async function main() {
  loadEnvConfig(process.cwd());
  const { rows } = await connectDatabase().execute<{ migration: string; relation_name: string; readable: boolean | null }>(sql`
    SELECT migration, relation_name, has_table_privilege(to_regclass(relation_name), 'SELECT') AS readable
    FROM (VALUES
      ('0007', 'program_round_versions'),
      ('0008', 'program_round_coverage_versions'),
      ('0009', 'program_round_financing_versions'),
      ('0010', 'program_round_requirement_versions')
    ) AS history(migration, relation_name)
    ORDER BY migration
  `);

  for (const { migration, relation_name, readable } of rows) {
    const state = readable === null ? "tabla ausente" : readable ? "lectura disponible" : "sin permiso SELECT";
    console.log(`${migration} ${relation_name} · ${state}`);
  }

  if (rows.some(({ readable }) => readable !== true)) process.exitCode = 1;
}

main().catch(() => {
  console.error("No se pudo comprobar el historial. Revisa DATABASE_URL y la conexión a PostgreSQL.");
  process.exitCode = 1;
});
