import { createHash } from "node:crypto";
import { loadEnvConfig } from "@next/env";
import { neon } from "@neondatabase/serverless";
import { databaseUrl } from "../src/config/database-env";

async function main() {
  loadEnvConfig(process.cwd());
  const connection = databaseUrl(process.env, "query");
  const target = new URL(connection);
  const scope = createHash("sha256").update(JSON.stringify([
    target.hostname.toLowerCase().replace(/-pooler(?=\..*\.neon\.tech$)/, ""),
    target.port || "5432",
    decodeURIComponent(target.pathname),
    decodeURIComponent(target.username),
  ])).digest("hex");
  const sql = neon(connection, {
    fetchOptions: { signal: AbortSignal.timeout(15_000) },
  });
  const [[snapshot]] = await sql.transaction([
    sql`SELECT clock_timestamp() AS captured_at,
               pg_postmaster_start_time() AS server_started_at,
               d.stats_reset,
               t.seq_scan::text AS seq_scan,
               t.idx_scan::text AS idx_scan,
               io.heap_blks_read::text AS heap_blks_read,
               io.heap_blks_hit::text AS heap_blks_hit
        FROM pg_stat_user_tables AS t
        JOIN pg_statio_user_tables AS io USING (relid)
        JOIN pg_stat_database AS d ON d.datname = current_database()
        WHERE t.relid = 'public.program_rounds'::regclass`,
  ], { readOnly: true });

  if (!snapshot) throw new Error("Estadísticas no disponibles");
  console.log(JSON.stringify({ scope, ...snapshot }));
}

main().catch(() => {
  console.error("No se pudieron leer las estadísticas de program_rounds. Revisa DATABASE_URL, la tabla y los permisos de lectura.");
  process.exitCode = 1;
});
