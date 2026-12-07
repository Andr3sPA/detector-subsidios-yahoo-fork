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

export type SourceMonitorReviewDecision = "no_catalog_change" | "follow_up_required";

export async function recordSourceMonitorReview(
  db: SqlExecutor,
  input: {
    sourceKey: string;
    decision: string;
    note: string;
    reviewedBy: string;
    workflowRunId: string;
  },
): Promise<{
  id: number;
  sourceKey: string;
  decision: SourceMonitorReviewDecision;
  alreadyRecorded: boolean;
}> {
  const target = sourceMonitorTargets.find(({ sourceKey }) => sourceKey === input.sourceKey);
  if (!target) throw new Error("La fuente no pertenece a la lista aprobada para revisión.");
  if (input.decision !== "no_catalog_change" && input.decision !== "follow_up_required") {
    throw new Error("La decisión de revisión no es válida.");
  }
  const note = input.note.trim();
  if (!note || note.length > 500 || /[\r\n]/.test(note)) {
    throw new Error("La nota de revisión debe ser una línea de entre 1 y 500 caracteres.");
  }
  if (!/^[A-Za-z0-9]([A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(input.reviewedBy)) {
    throw new Error("La identidad del revisor no es válida.");
  }
  if (!/^\d{1,20}$/.test(input.workflowRunId)) {
    throw new Error("El identificador de ejecución no es válido.");
  }

  const [relations] = resultRows(await db.execute(sql`
    select
      to_regclass('public.source_monitor_state') as state_relation,
      to_regclass('public.source_monitor_reviews') as reviews_relation
  `));
  if (!relations || relations.state_relation === null || relations.state_relation === undefined) {
    throw new Error("Aplica la migración 0016 antes de revisar señales técnicas.");
  }
  if (relations.reviews_relation === null || relations.reviews_relation === undefined) {
    throw new Error("Aplica la migración 0018 antes de registrar decisiones de revisión.");
  }

  const rows = resultRows(await db.execute(sql`
    with previous_review as (
      select id, source_key, decision, note, reviewed_by
      from source_monitor_reviews
      where workflow_run_id = ${input.workflowRunId}
    ), pending as (
      update source_monitor_state
      set needs_review = ${input.decision === "follow_up_required"}
      where source_key = ${target.sourceKey}
        and needs_review = true
        and not exists (select 1 from previous_review)
      returning source_key
    ), recorded as (
      insert into source_monitor_reviews (
        source_key, decision, note, reviewed_by, workflow_run_id
      )
      select pending.source_key, ${input.decision}, ${note},
        ${input.reviewedBy}, ${input.workflowRunId}
      from pending
      on conflict (workflow_run_id) do nothing
      returning id, source_key, decision, note, reviewed_by
    )
    select id, source_key, decision, note, reviewed_by, false as already_recorded
    from recorded
    union all
    select id, source_key, decision, note, reviewed_by, true as already_recorded
    from previous_review
  `));
  const [row] = rows;
  if (!row) throw new Error("No existe una señal pendiente para registrar esta revisión.");
  if (
    row.source_key !== target.sourceKey
    || row.decision !== input.decision
    || row.note !== note
    || row.reviewed_by !== input.reviewedBy
  ) {
    throw new Error("La ejecución ya contiene una revisión distinta.");
  }
  return {
    id: Number(row.id),
    sourceKey: target.sourceKey,
    decision: input.decision,
    alreadyRecorded: row.already_recorded === true,
  };
}
