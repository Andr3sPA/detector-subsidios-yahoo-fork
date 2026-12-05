import { loadEnvConfig } from "@next/env";
import { checkRoundHistory } from "./round-history-check";

loadEnvConfig(process.cwd());
checkRoundHistory(process.argv.includes("--include-catalog")).catch(() => {
  console.error("No se pudo comprobar el esquema. Revisa DATABASE_URL y la conexión a PostgreSQL.");
  process.exitCode = 1;
});
