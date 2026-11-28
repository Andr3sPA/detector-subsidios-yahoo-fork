import { loadEnvConfig } from "@next/env";
import { connectDatabase } from "../src/db";
import { seedCatalog } from "../src/repositories/catalog-seed";

async function main() {
  loadEnvConfig(process.cwd());
  const { attempted, existing } = await seedCatalog(connectDatabase());
  console.log(`Catálogo inicial: ${attempted} ediciones procesadas y ${existing} que ya estaban en la base.`);
}

main().catch(() => {
  console.error("No se completó la carga. Comprueba DATABASE_URL y ejecuta npm run db:migrate antes de reintentar.");
  process.exitCode = 1;
});
