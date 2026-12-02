import { loadEnvConfig } from "@next/env";
import { connectDatabase } from "../src/db";
import { registerMinviviendaHousingSource } from "../src/repositories/minvivienda-assignments";
import { runMinviviendaHousingSyncPage } from "../src/services/minvivienda-sync";

async function main() {
  loadEnvConfig(process.cwd());
  const db = connectDatabase();
  const sourceId = await registerMinviviendaHousingSource(db);
  const result = await runMinviviendaHousingSyncPage(db, { sourceId });
  console.log(JSON.stringify(result));
}

main().catch(() => {
  console.error("No se completó la página de MinVivienda. Comprueba DATABASE_URL y la migración 0012.");
  process.exitCode = 1;
});
