import { appendFile } from "node:fs/promises";
import { loadEnvConfig } from "@next/env";
import { connectDatabase } from "../src/db";
import { createSourceMonitorStore } from "../src/repositories/source-monitor";
import {
  runOfficialSourceMonitor,
  sourceMonitorHasOperationalError,
} from "../src/services/source-monitor";

async function main() {
  loadEnvConfig(process.cwd());
  const db = connectDatabase();
  const results = await runOfficialSourceMonitor(createSourceMonitorStore(db));
  console.log(JSON.stringify(results.map(({ sourceKey, canonicalUrl, httpStatus, observedAt, signal, errorCode }) => ({
    sourceKey,
    canonicalUrl,
    httpStatus,
    observedAt,
    signal,
    errorCode,
  }))));

  if (process.env.GITHUB_STEP_SUMMARY) {
    const rows = results.map((result) =>
      `| ${result.sourceKey} | ${result.httpStatus ?? "sin respuesta"} | ${result.observedAt} | ${result.signal} |`);
    await appendFile(
      process.env.GITHUB_STEP_SUMMARY,
      `\n## Monitor técnico de fuentes\n\n| Dataset | HTTP | Observado (UTC) | Señal |\n| --- | ---: | --- | --- |\n${rows.join("\n")}\n\nLas señales \`needs_review\` requieren revisión humana y no cambian estados del catálogo.\n`,
      "utf8",
    );
  }

  if (sourceMonitorHasOperationalError(results)) process.exitCode = 1;
}

main().catch(() => {
  console.error("No se completó el monitor. Comprueba DATABASE_URL y que la migración 0016 esté aplicada.");
  process.exitCode = 1;
});
