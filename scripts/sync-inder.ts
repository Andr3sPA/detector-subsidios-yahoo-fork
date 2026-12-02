import { loadEnvConfig } from "@next/env";
import { connectDatabase } from "../src/db";
import { registerInderSource } from "../src/repositories/inder-offers";
import { runInderOfferSyncPage } from "../src/services/inder-sync";

async function main() {
  loadEnvConfig(process.cwd());
  const db = connectDatabase();
  const sourceId = await registerInderSource(db);
  const result = await runInderOfferSyncPage(db, { sourceId });
  console.log(JSON.stringify(result));
}

main().catch(() => {
  console.error("No se completó la sincronización de INDER. Comprueba DATABASE_URL y la migración 0015.");
  process.exitCode = 1;
});
