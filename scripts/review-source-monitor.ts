import { appendFile } from "node:fs/promises";
import { loadEnvConfig } from "@next/env";
import { connectDatabase } from "../src/db";
import { recordSourceMonitorReview } from "../src/repositories/source-monitor";
import { sourceMonitorTargets } from "../src/services/source-monitor";

async function main() {
  loadEnvConfig(process.cwd());
  if (process.env.GITHUB_ACTIONS !== "true" || process.env.GITHUB_REF !== "refs/heads/main") {
    throw new Error("Las revisiones solo se registran desde workflow_dispatch en main.");
  }

  const sourceKey = process.env.REVIEW_SOURCE_KEY ?? "";
  const decision = process.env.REVIEW_DECISION ?? "";
  const note = process.env.REVIEW_NOTE ?? "";
  const reviewedBy = process.env.GITHUB_ACTOR ?? "";
  const workflowRunId = process.env.GITHUB_RUN_ID ?? "";
  const result = await recordSourceMonitorReview(connectDatabase(), {
    sourceKey,
    decision,
    note,
    reviewedBy,
    workflowRunId,
  });
  const target = sourceMonitorTargets.find(({ sourceKey: key }) => key === result.sourceKey);
  if (!target) throw new Error("La fuente revisada no pertenece a la lista aprobada.");

  console.log(JSON.stringify({
    sourceKey: result.sourceKey,
    decision: result.decision,
    reviewedBy,
    alreadyRecorded: result.alreadyRecorded,
  }));
  if (process.env.GITHUB_STEP_SUMMARY) {
    const outcome = result.decision === "no_catalog_change"
      ? "Revisión cerrada sin cambios en el catálogo"
      : "Seguimiento requerido; la señal continúa pendiente";
    await appendFile(
      process.env.GITHUB_STEP_SUMMARY,
      `\n## Revisión técnica de fuente\n\n- Dataset: ${target.name} (${target.sourceKey})\n- Resultado: ${outcome}\n- Revisor: ${reviewedBy}\n- Evidencia oficial: ${target.datasetUrl}\n- Nota registrada en el historial; no se incluye en el resumen público.\n`,
      "utf8",
    );
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "No se pudo registrar la revisión.");
  process.exitCode = 1;
});
