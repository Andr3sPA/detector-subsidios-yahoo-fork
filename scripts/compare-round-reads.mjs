import { readFileSync } from "node:fs";

const counters = ["seq_scan", "idx_scan", "heap_blks_read", "heap_blks_hit"];

function readSnapshot(path) {
  const snapshot = JSON.parse(readFileSync(path, "utf8").replace(/^\uFEFF/, ""));
  if (!snapshot || typeof snapshot !== "object"
    || ![snapshot.captured_at, snapshot.server_started_at].every((value) => typeof value === "string" && Number.isFinite(Date.parse(value)))
    || (snapshot.stats_reset !== null && (typeof snapshot.stats_reset !== "string" || !Number.isFinite(Date.parse(snapshot.stats_reset))))
    || (snapshot.scope !== undefined && (typeof snapshot.scope !== "string" || !/^[a-f0-9]{64}$/.test(snapshot.scope)))
    || !counters.every((key) => typeof snapshot[key] === "string" && /^\d+$/.test(snapshot[key]))) {
    throw new Error("Captura inválida. Usa la salida JSON de db:stats:rounds.");
  }
  return snapshot;
}

try {
  const paths = process.argv.slice(2);
  if (paths.length !== 2) throw new Error("Indica los archivos inicial y final en ese orden.");
  const [initial, final] = paths.map(readSnapshot);
  if (initial.scope !== final.scope) {
    throw new Error("Las capturas tienen distinto origen o solo una identifica su origen. Toma dos capturas con la misma conexión.");
  }
  const elapsedMs = Date.parse(final.captured_at) - Date.parse(initial.captured_at);
  if (elapsedMs <= 0) throw new Error("La captura final debe ser posterior a la inicial.");
  if (initial.server_started_at !== final.server_started_at || initial.stats_reset !== final.stats_reset) {
    throw new Error("Cambió el inicio del servidor o el reinicio de estadísticas. Toma una nueva captura inicial.");
  }
  const deltas = Object.fromEntries(counters.map((key) => {
    const delta = BigInt(final[key]) - BigInt(initial[key]);
    if (delta < 0n) throw new Error(`El contador ${key} disminuyó. Toma una nueva captura inicial.`);
    return [key, delta.toString()];
  }));
  if (!initial.scope) console.error("Capturas anteriores sin huella de origen. Confirma que provengan de la misma conexión.");
  console.log(JSON.stringify({ elapsed_ms: elapsedMs, deltas }));
} catch (error) {
  console.error(error instanceof SyntaxError ? "La captura contiene JSON inválido." : error.message);
  process.exitCode = 1;
}
