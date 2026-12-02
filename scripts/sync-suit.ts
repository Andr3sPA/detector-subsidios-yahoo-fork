import { loadEnvConfig } from "@next/env";
import { connectDatabase } from "../src/db";
import { registerSuitSource } from "../src/repositories/suit-procedures";
import { runSuitSyncPage } from "../src/services/suit-sync";

async function main() {
  loadEnvConfig(process.cwd());
  const db = connectDatabase();
  const sourceId = await registerSuitSource(db);
  const result = await runSuitSyncPage(db, { sourceId });
  console.log(JSON.stringify(result));
}

main().catch(() => {
  console.error("No se completó la página de SUIT. Comprueba DATABASE_URL y la migración 0013.");
  process.exitCode = 1;
});
