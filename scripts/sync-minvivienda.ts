import { loadEnvConfig } from "@next/env";
import { connectDatabase } from "../src/db";
import { registerMinviviendaHousingSource } from "../src/repositories/minvivienda-assignments";
import { runMinviviendaHousingSyncPages } from "../src/services/minvivienda-sync";

async function main() {
  loadEnvConfig(process.cwd());
  const db = connectDatabase();
  const sourceId = await registerMinviviendaHousingSource(db);
  const result = await runMinviviendaHousingSyncPages(db, { sourceId });
  console.log(JSON.stringify(result));
}

main().catch(() => {
  console.error("No se completó la sincronización de MinVivienda. Comprueba DATABASE_URL y la migración 0012.");
  process.exitCode = 1;
});
