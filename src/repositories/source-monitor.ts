import { sql, type SQL } from "drizzle-orm";
import {
  sourceMonitorTargets,
  type SourceMonitorState,
  type SourceMonitorStore,
} from "../services/source-monitor";

type SqlExecutor = { execute: (query: SQL) => PromiseLike<unknown> };
type QueryRow = Record<string, unknown>;

function isRow(value: unknown): value is QueryRow {
  return typeof value === "object" && value !== null;
}

function resultRows(result: unknown): QueryRow[] {
  if (Array.isArray(result)) return result.filter(isRow);
  if (isRow(result) && Array.isArray(result.rows)) return result.rows.filter(isRow);
  throw new Error("La base devolvió un resultado inesperado al leer el monitor de fuentes.");
}

function dateValue(value: unknown, field: string): Date {
  const date = value instanceof Date ? value : new Date(String(value));
  if (!Number.isFinite(date.getTime())) throw new Error(`La fecha ${field} del monitor no es válida.`);
  return date;
}

function nullableText(value: unknown) {
  return typeof value === "string" ? value : null;
}

function readState(row: QueryRow): SourceMonitorState {
  const httpStatus = row.http_status === null || row.http_status === undefined
    ? null
    : Number(row.http_status);
  if (httpStatus !== null && (!Number.isInteger(httpStatus) || httpStatus < 100 || httpStatus > 599)) {
    throw new Error("El estado HTTP guardado por el monitor no es válido.");
  }
  if (typeof row.source_key !== "string" || typeof row.canonical_url !== "string") {
    throw new Error("La identidad guardada por el monitor no es válida.");
  }
  if (typeof row.needs_review !== "boolean") {
    throw new Error("La señal de revisión guardada por el monitor no es válida.");
  }
  return {
    sourceKey: row.source_key,
    canonicalUrl: row.canonical_url,
    httpStatus,
    observedAt: dateValue(row.observed_at, "observed_at"),
    etag: nullableText(row.etag),
    lastModified: nullableText(row.last_modified),
    contentHash: nullableText(row.content_hash),
    needsReview: row.needs_review,
    lastChangeAt: row.last_change_at === null || row.last_change_at === undefined
      ? null
      : dateValue(row.last_change_at, "last_change_at"),
  };
}

export function createSourceMonitorStore(db: SqlExecutor): SourceMonitorStore {
  return {
    async read(sourceKey) {
      const result = await db.execute(sql`
        select source_key, canonical_url, http_status, observed_at, etag,
          last_modified, content_hash, needs_review, last_change_at
        from source_monitor_state
        where source_key = ${sourceKey}
        limit 1
      `);
      const [row] = resultRows(result);
      return row ? readState(row) : null;
    },
    async write(state) {
      const result = await db.execute(sql`
        insert into source_monitor_state (
          source_key, canonical_url, http_status, observed_at, etag,
          last_modified, content_hash, needs_review, last_change_at
        ) values (
          ${state.sourceKey}, ${state.canonicalUrl}, ${state.httpStatus},
          ${state.observedAt.toISOString()}::timestamptz, ${state.etag},
          ${state.lastModified}, ${state.contentHash}, ${state.needsReview},
          ${state.lastChangeAt?.toISOString() ?? null}::timestamptz
        )
        on conflict (source_key) do update set
          canonical_url = excluded.canonical_url,
          http_status = excluded.http_status,
          observed_at = excluded.observed_at,
          etag = excluded.etag,
          last_modified = excluded.last_modified,
          content_hash = coalesce(excluded.content_hash, source_monitor_state.content_hash),
          needs_review = source_monitor_state.needs_review or excluded.needs_review,
          last_change_at = case
            when source_monitor_state.needs_review then source_monitor_state.last_change_at
            else coalesce(excluded.last_change_at, source_monitor_state.last_change_at)
          end
        returning source_key
      `);
      if (resultRows(result).length !== 1) {
        throw new Error("No se guardó la observación técnica del monitor.");
      }
    },
  };
}

export type SourceMonitorReview = {
  sourceKey: string;
  name: string;
  datasetUrl: string;
  httpStatus: number | null;
  observedAt: Date;
  lastChangeAt: Date;
};

export async function listPendingSourceMonitorReviews(
  db: SqlExecutor,
): Promise<{ kind: "unconfigured" } | { kind: "ready"; reviews: SourceMonitorReview[] }> {
  const [relation] = resultRows(await db.execute(sql`
    select to_regclass('public.source_monitor_state') as relation_name
  `));
  if (relation?.relation_name === null || relation?.relation_name === undefined) {
    return { kind: "unconfigured" };
  }

  const targets = new Map<string, (typeof sourceMonitorTargets)[number]>(
    sourceMonitorTargets.map((target) => [target.sourceKey, target]),
  );
  const sourceKeys = sourceMonitorTargets.map(({ sourceKey }) => sql`${sourceKey}`);
  const rows = resultRows(await db.execute(sql`
    select source_key, canonical_url, http_status, observed_at, last_change_at
    from source_monitor_state
    where needs_review = true
      and source_key in (${sql.join(sourceKeys, sql`, `)})
    order by last_change_at asc
  `));

  const reviews = rows.map((row): SourceMonitorReview => {
    if (typeof row.source_key !== "string") {
      throw new Error("La identidad guardada en la cola del monitor no es válida.");
    }
    const target = targets.get(row.source_key);
    if (!target || row.canonical_url !== target.canonicalUrl) {
      throw new Error("La fuente guardada en la cola del monitor no coincide con la lista aprobada.");
    }
    const httpStatus = row.http_status === null || row.http_status === undefined
      ? null
      : Number(row.http_status);
    if (httpStatus !== null && (!Number.isInteger(httpStatus) || httpStatus < 100 || httpStatus > 599)) {
      throw new Error("El estado HTTP guardado en la cola del monitor no es válido.");
    }
    if (row.last_change_at === null || row.last_change_at === undefined) {
      throw new Error("La señal pendiente del monitor no tiene fecha de cambio.");
    }
    return {
      sourceKey: target.sourceKey,
      name: target.name,
      datasetUrl: target.datasetUrl,
      httpStatus,
      observedAt: dateValue(row.observed_at, "observed_at"),
      lastChangeAt: dateValue(row.last_change_at, "last_change_at"),
    };
  });

  return { kind: "ready", reviews };
}
