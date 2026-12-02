import { randomUUID } from "node:crypto";
import { sql, type SQL } from "drizzle-orm";
import { z } from "zod";

type SqlExecutor = { execute: (query: SQL) => PromiseLike<unknown> };
type QueryRow = Record<string, unknown>;

function rowsFrom(result: unknown): QueryRow[] {
  if (Array.isArray(result)) return result.filter(isQueryRow);
  if (isQueryRow(result) && Array.isArray(result.rows)) {
    return result.rows.filter(isQueryRow);
  }
  throw new Error("La base de datos devolvió un resultado inesperado para la sincronización.");
}

function isQueryRow(value: unknown): value is QueryRow {
  return typeof value === "object" && value !== null;
}

function assertValidDate(value: Date) {
  if (!Number.isFinite(value.getTime())) throw new Error("La fecha de sincronización no es válida.");
}

function assertSourceId(sourceId: number) {
  if (!Number.isSafeInteger(sourceId) || sourceId < 1) {
    throw new Error("El identificador de fuente debe ser un entero positivo.");
  }
}

const jobIdSchema = z.string().uuid();
const errorCodeSchema = z.string().regex(/^[A-Z][A-Z0-9_]{0,39}$/);

export async function beginSourceSync(
  db: SqlExecutor,
  sourceId: number,
  startedAt: Date,
  jobId = randomUUID(),
) {
  assertSourceId(sourceId);
  assertValidDate(startedAt);
  const id = jobIdSchema.parse(jobId);
  await db.execute(sql`
    insert into sync_jobs (id, source_id, status, started_at)
    values (${id}, ${sourceId}, 'running'::sync_job_status, ${startedAt.toISOString()}::timestamptz)
  `);
  return id;
}

export async function beginOrResumeSourceSync(
  db: SqlExecutor,
  sourceId: number,
  startedAt: Date,
) {
  assertSourceId(sourceId);
  assertValidDate(startedAt);
  const jobId = randomUUID();
  const result = await db.execute(sql`
    with existing_job as (
      select id
      from sync_jobs
      where source_id = ${sourceId}
        and status = 'running'::sync_job_status
      order by started_at
      limit 1
    ), inserted_job as (
      insert into sync_jobs (id, source_id, status, started_at)
      select ${jobId}, ${sourceId}, 'running'::sync_job_status,
        ${startedAt.toISOString()}::timestamptz
      where not exists (select 1 from existing_job)
      on conflict do nothing
      returning id
    )
    select id from existing_job
    union all
    select id from inserted_job
    limit 1
  `);
  const [job] = rowsFrom(result);
  if (typeof job?.id === "string") return jobIdSchema.parse(job.id);

  const concurrentResult = await db.execute(sql`
    select id from sync_jobs
    where source_id = ${sourceId}
      and status = 'running'::sync_job_status
    order by started_at
    limit 1
  `);
  const [concurrentJob] = rowsFrom(concurrentResult);
  if (typeof concurrentJob?.id === "string") return jobIdSchema.parse(concurrentJob.id);
  throw new Error("No se pudo iniciar ni reanudar la sincronización de la fuente.");
}

export async function getSourceSyncResumeOffset(db: SqlExecutor, sourceId: number) {
  assertSourceId(sourceId);
  const result = await db.execute(sql`
    select case when is_complete then 0 else next_offset end as resume_offset
    from sync_checkpoints
    where source_id = ${sourceId}
  `);
  const [checkpoint] = rowsFrom(result);
  if (!checkpoint) return 0;
  const offset = Number(checkpoint.resume_offset);
  if (!Number.isSafeInteger(offset) || offset < 0) {
    throw new Error("El checkpoint guardado contiene un cursor inválido.");
  }
  return offset;
}

export async function commitSourceSyncPage(
  db: SqlExecutor,
  input: {
    jobId: string;
    sourceId: number;
    pageOffset: number;
    nextOffset: number | null;
    verifiedAt: Date;
  },
) {
  const jobId = jobIdSchema.parse(input.jobId);
  assertSourceId(input.sourceId);
  assertValidDate(input.verifiedAt);
  if (!Number.isSafeInteger(input.pageOffset) || input.pageOffset < 0) {
    throw new Error("El offset de la página debe ser un entero no negativo.");
  }
  if (input.nextOffset !== null
    && (!Number.isSafeInteger(input.nextOffset) || input.nextOffset <= input.pageOffset)) {
    throw new Error("El siguiente offset debe avanzar la página.");
  }

  const result = await db.execute(sql`
    with advanced_job as (
      update sync_jobs
      set status = case
            when ${input.nextOffset}::integer is null then 'completed'::sync_job_status
            else 'running'::sync_job_status
          end,
          completed_at = case
            when ${input.nextOffset}::integer is null then ${input.verifiedAt.toISOString()}::timestamptz
            else null
          end
      where id = ${jobId}
        and source_id = ${input.sourceId}
        and status = 'running'::sync_job_status
        and coalesce((
          select case when checkpoint.is_complete then 0 else checkpoint.next_offset end
          from sync_checkpoints checkpoint
          where checkpoint.source_id = ${input.sourceId}
        ), 0) = ${input.pageOffset}
      returning id, source_id
    ), checkpoint_write as (
      insert into sync_checkpoints (
        source_id, job_id, last_page_offset, next_offset, is_complete, verified_at
      )
      select source_id, id, ${input.pageOffset}, ${input.nextOffset}::integer,
        ${input.nextOffset === null}, ${input.verifiedAt.toISOString()}::timestamptz
      from advanced_job
      on conflict (source_id) do update set
        job_id = excluded.job_id,
        last_page_offset = excluded.last_page_offset,
        next_offset = excluded.next_offset,
        is_complete = excluded.is_complete,
        verified_at = excluded.verified_at
      returning source_id
    )
    select 'committed' as outcome from checkpoint_write
    union all
    select 'duplicate' as outcome
    where exists (
      select 1
      from sync_checkpoints checkpoint
      where checkpoint.source_id = ${input.sourceId}
        and checkpoint.job_id = ${jobId}
        and (
          checkpoint.last_page_offset = ${input.pageOffset}
          or (not checkpoint.is_complete and checkpoint.next_offset > ${input.pageOffset})
          or (checkpoint.is_complete and checkpoint.last_page_offset > ${input.pageOffset})
        )
    )
  `);
  const [outcome] = rowsFrom(result);
  if (outcome?.outcome === "committed") return "committed" as const;
  if (outcome?.outcome === "duplicate") return "duplicate" as const;
  throw new Error("No se avanzó el checkpoint: el trabajo no está activo o el offset no coincide.");
}

export async function failSourceSync(
  db: SqlExecutor,
  input: { jobId: string; sourceId: number; failedAt: Date; errorCode: string },
) {
  const jobId = jobIdSchema.parse(input.jobId);
  assertSourceId(input.sourceId);
  assertValidDate(input.failedAt);
  const errorCode = errorCodeSchema.parse(input.errorCode);
  const result = await db.execute(sql`
    update sync_jobs
    set status = 'failed'::sync_job_status,
        completed_at = ${input.failedAt.toISOString()}::timestamptz,
        error_code = ${errorCode}
    where id = ${jobId}
      and source_id = ${input.sourceId}
      and status = 'running'::sync_job_status
    returning id
  `);
  if (rowsFrom(result).length !== 1) {
    throw new Error("No se marcó el trabajo como fallido: no existe o ya terminó.");
  }
}
