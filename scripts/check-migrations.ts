import { loadEnvConfig } from "@next/env";
import { neon } from "@neondatabase/serverless";
import journal from "../drizzle/meta/_journal.json";
import { assertMatchingNeonTargets, databaseUrl } from "../src/config/database-env";
import { checkRoundHistory } from "./round-history-check";

async function main() {
  loadEnvConfig(process.cwd());
  const migrationUrl = databaseUrl(process.env, "migration");
  const checkDeploy = process.argv.includes("--check-deploy");
  if (checkDeploy || process.argv.includes("--check-target")) {
    try {
      assertMatchingNeonTargets(databaseUrl(process.env, "query"), migrationUrl);
    } catch (error) {
      console.error(error instanceof Error && !(error instanceof URIError)
        ? error.message
        : "Revisa el nombre de la base en las URL de PostgreSQL.");
      process.exitCode = 1;
      return;
    }
  }
  await checkRegistry(migrationUrl).catch(() => {
    console.error("No se pudo leer el registro de migraciones. Revisa la conexión y los permisos de lectura.");
    process.exitCode = 1;
  });
  if (checkDeploy) {
    await checkRoundHistory(true).catch(() => {
      console.error("No se pudo comprobar el esquema. Revisa DATABASE_URL y la conexión a PostgreSQL.");
      process.exitCode = 1;
    });
  }
}

async function checkRegistry(migrationUrl: string) {
  const query = neon(migrationUrl);
  const [registry] = await query`
    SELECT to_regclass('drizzle.__drizzle_migrations') IS NOT NULL AS present
  `;

  if (!registry.present) {
    console.error("No existe el registro de migraciones de Drizzle en la conexión de migración.");
    process.exitCode = 1;
    return;
  }

  const rows = await query`SELECT created_at::text AS applied_at FROM drizzle.__drizzle_migrations`;
  const recorded = new Set(rows.map(({ applied_at }) => applied_at));
  const latest = rows.reduce((max, { applied_at }) => Math.max(max, Number(applied_at)), 0);

  for (const { tag, when } of journal.entries) {
    if (recorded.has(String(when))) {
      console.log(`${tag} · registrada`);
      continue;
    }
    const state = when <= latest ? "sin registro, anterior a la última aplicada" : "pendiente";
    console.log(`${tag} · ${state}`);
    process.exitCode = 1;
  }
}

main().catch(() => {
  console.error("Revisa la configuración de la conexión de migración.");
  process.exitCode = 1;
});
