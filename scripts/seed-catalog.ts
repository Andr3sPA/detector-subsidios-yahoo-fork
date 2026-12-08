import { loadEnvConfig } from "@next/env";
import { connectDatabase } from "../src/db";
import { seedCatalog } from "../src/repositories/catalog-seed";

async function main() {
  loadEnvConfig(process.cwd());
  const reconcileExisting = process.argv.includes("--reconcile");
  const { attempted, existing, observations } = await seedCatalog(connectDatabase(), { reconcileExisting });
  const existingSummary = reconcileExisting
    ? `${existing} existentes reconciliadas con las fichas del repositorio`
    : `${existing} existentes conservadas`;
  console.log(`Catálogo inicial: ${attempted} ediciones nuevas, ${existingSummary} y ${observations} observaciones oficiales nuevas.`);
}

main().catch(() => {
  console.error("No se completó la carga. Comprueba DATABASE_URL y ejecuta npm run db:migrate antes de reintentar.");
  process.exitCode = 1;
});
