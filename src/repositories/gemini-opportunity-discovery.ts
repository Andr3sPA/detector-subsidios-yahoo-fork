import { sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import {
  opportunityDiscoverySearchTerms,
  type OpportunityDiscoverySearchCache,
} from "../services/sources/opportunity-discovery";
import {
  geminiOpportunityProposalSchema,
  deduplicateDiscoveryItems,
  type DiscoverySourceItem,
  type GeminiOpportunityProposal,
  type OpportunityDiscoveryStore,
  type StoredDiscoveryItem,
} from "../services/sources/gemini-opportunity-discovery";

type SqlExecutor = { execute: (query: SQL) => PromiseLike<unknown> };
type QueryRow = Record<string, unknown>;

const sourceItemSchema = z.object({
  key: z.string().regex(/^[0-9a-f]{64}$/),
  sourceKey: z.string().regex(/^[a-z0-9][a-z0-9-]{0,39}$/),
  sourceUrl: z.string().url(),
  title: z.string().min(1).max(200),
  license: z.enum(["CC BY-SA 4.0", "CC BY 4.0", "CC0 1.0", "No se presume licencia"]),
  sourceExcerpt: z.string().max(2_000),
}).strict();
const errorCodeSchema = z.string().regex(/^[A-Z][A-Z0-9_]{0,39}$/);
const uuidSchema = z.string().uuid();

function isRow(value: unknown): value is QueryRow {
  return typeof value === "object" && value !== null;
}

function resultRows(result: unknown): QueryRow[] {
  if (Array.isArray(result)) return result.filter(isRow);
  if (isRow(result) && Array.isArray(result.rows)) return result.rows.filter(isRow);
  throw new Error("La base devolvió un resultado inesperado en el descubrimiento de oportunidades.");
}

function dateValue(value: unknown, field: string) {
  const date = value instanceof Date ? value : new Date(String(value));
  if (!Number.isFinite(date.getTime())) {
    throw new Error(`La fecha ${field} guardada en el descubrimiento de oportunidades no es válida.`);
  }
  return date;
}

function nullableText(value: unknown) {
  return typeof value === "string" ? value : null;
}

function assertOfficialUrl(value: string) {
  const url = new URL(value);
  if (
    url.protocol !== "https:"
    || !["www.datos.gov.co", "prosperidadsocial.gov.co"].includes(url.hostname)
    || url.username
    || url.password
  ) {
    throw new Error("La fuente del candidato no pertenece al dominio oficial permitido.");
  }
}

function validateSourceItem(item: DiscoverySourceItem) {
  const parsed = sourceItemSchema.parse(item);
  assertOfficialUrl(parsed.sourceUrl);
}

export function createOpportunityDiscoveryStore(db: SqlExecutor): OpportunityDiscoveryStore & {
  searchCache: OpportunityDiscoverySearchCache;
} {
  const store: OpportunityDiscoveryStore = {
    async acquire(runId, now, leaseUntil) {
      const id = uuidSchema.parse(runId);
      const [acquired] = resultRows(await db.execute(sql`
        insert into opportunity_discovery_state (
          id, last_started_at, lease_token, lease_until, status, error_code
        ) values (
          'global', ${now.toISOString()}::timestamptz, ${id},
          ${leaseUntil.toISOString()}::timestamptz, 'running'::opportunity_discovery_run_status, null
        )
        on conflict (id) do update set
          last_started_at = excluded.last_started_at,
          lease_token = excluded.lease_token,
          lease_until = excluded.lease_until,
          status = 'running'::opportunity_discovery_run_status,
          error_code = null
        where (opportunity_discovery_state.lease_until is null
          or opportunity_discovery_state.lease_until <= ${now.toISOString()}::timestamptz)
          and (opportunity_discovery_state.last_started_at is null
          or opportunity_discovery_state.last_started_at
            <= ${now.toISOString()}::timestamptz - interval '14 days')
        returning id
      `));
      if (acquired?.id === "global") return { acquired: true };

      const [state] = resultRows(await db.execute(sql`
        select last_started_at, lease_until from opportunity_discovery_state where id = 'global'
      `));
      if (!state) throw new Error("No se pudo leer el estado del gate de descubrimiento.");
      const lease = state.lease_until === null || state.lease_until === undefined
        ? null
        : dateValue(state.lease_until, "lease_until");
      return {
        acquired: false,
        reason: lease && lease > now ? "busy" : "cadence_limited",
      };
    },

    async release(runId, status, errorCode) {
      const id = uuidSchema.parse(runId);
      const code = errorCode === null ? null : errorCodeSchema.parse(errorCode);
      if (status === "completed" && code !== null) {
        throw new Error("Una ejecución completada no puede guardar un código de error.");
      }
      if (status !== "completed" && code === null) {
        throw new Error("Una ejecución fallida debe guardar un código de error seguro.");
      }
      const rows = resultRows(await db.execute(sql`
        update opportunity_discovery_state
        set lease_token = null,
            lease_until = null,
            status = ${status}::opportunity_discovery_run_status,
            error_code = ${code}
        where id = 'global' and lease_token = ${id}
        returning id
      `));
      if (rows.length !== 1) throw new Error("No se liberó el lease de descubrimiento vigente.");
    },

    async enqueue(items, now) {
      const parsed = deduplicateDiscoveryItems(items).map((item) => {
        validateSourceItem(item);
        return {
          source_item_key: item.key,
          source_key: item.sourceKey,
          source_url: item.sourceUrl,
          title: item.title,
          license: item.license,
          source_excerpt: item.sourceExcerpt,
        };
      });
      if (parsed.length === 0) return;
      const inserted = resultRows(await db.execute(sql`
        with discovered as (
          select * from jsonb_to_recordset(${JSON.stringify(parsed)}::jsonb) as row_data(
            source_item_key text, source_key text, source_url text, title text,
            license text, source_excerpt text
          )
        )
        insert into opportunity_discovery_items (
          source_item_key, source_key, source_url, title, license, source_excerpt, status, checkpoint_at
        )
        select source_item_key, source_key, source_url, title, license, source_excerpt,
          'pending'::opportunity_discovery_item_status, ${now.toISOString()}::timestamptz
        from discovered
        on conflict (source_item_key) do update set
          source_key = excluded.source_key,
          source_url = excluded.source_url,
          title = excluded.title,
          license = excluded.license,
          source_excerpt = excluded.source_excerpt,
          status = 'pending'::opportunity_discovery_item_status,
          proposal = null,
          edition_identifier = null,
          is_complete = false,
          error_code = null,
          checkpoint_at = excluded.checkpoint_at,
          updated_at = excluded.checkpoint_at
        where opportunity_discovery_items.status <> 'processing'::opportunity_discovery_item_status
          and opportunity_discovery_items.source_excerpt is distinct from excluded.source_excerpt
        returning id
      `));
      void inserted;
    },

    async pending(limit) {
      if (!Number.isInteger(limit) || limit < 1 || limit > 20) {
        throw new Error("El límite de candidatos pendientes no es válido.");
      }
      const rows = resultRows(await db.execute(sql`
        select source_item_key, source_key, source_url, title, license, source_excerpt, status
        from opportunity_discovery_items
        where status in (
          'pending'::opportunity_discovery_item_status,
          'processing'::opportunity_discovery_item_status,
          'blocked_quota'::opportunity_discovery_item_status,
          'timed_out'::opportunity_discovery_item_status
        )
        order by created_at asc, id asc
        limit ${limit}
      `));
      return rows.map((row): StoredDiscoveryItem => {
        const status = row.status;
        if (
          typeof row.source_item_key !== "string"
          || typeof row.source_key !== "string"
          || typeof row.source_url !== "string"
          || typeof row.title !== "string"
          || typeof row.license !== "string"
          || typeof row.source_excerpt !== "string"
          || (status !== "pending" && status !== "processing"
            && status !== "blocked_quota" && status !== "timed_out")
        ) {
          throw new Error("La identidad guardada de un candidato pendiente no es válida.");
        }
        const license = sourceItemSchema.shape.license.parse(row.license);
        const sourceItem = {
          key: row.source_item_key,
          sourceKey: row.source_key,
          sourceUrl: row.source_url,
          title: row.title,
          license,
          sourceExcerpt: row.source_excerpt,
        } satisfies DiscoverySourceItem;
        validateSourceItem(sourceItem);
        return { ...sourceItem, status } satisfies StoredDiscoveryItem;
      });
    },

    async checkpointBeforeCall(itemKey, now) {
      const key = z.string().regex(/^[0-9a-f]{64}$/).parse(itemKey);
      const rows = resultRows(await db.execute(sql`
        update opportunity_discovery_items
        set status = 'processing'::opportunity_discovery_item_status,
            error_code = null,
            checkpoint_at = ${now.toISOString()}::timestamptz,
            model_started_at = ${now.toISOString()}::timestamptz,
            model_completed_at = null,
            updated_at = ${now.toISOString()}::timestamptz
        where source_item_key = ${key}
          and status in (
            'pending'::opportunity_discovery_item_status,
            'processing'::opportunity_discovery_item_status,
            'blocked_quota'::opportunity_discovery_item_status,
            'timed_out'::opportunity_discovery_item_status
          )
        returning id
      `));
      if (rows.length !== 1) throw new Error("El checkpoint previo a Gemini no se guardó.");
    },

    async saveProposal(itemKey, proposal, isComplete, now) {
      const key = z.string().regex(/^[0-9a-f]{64}$/).parse(itemKey);
      const parsedProposal = geminiOpportunityProposalSchema.parse(proposal);
      const duplicate = parsedProposal.canonicalUrl && parsedProposal.editionIdentifier
        ? resultRows(await db.execute(sql`
            select id from opportunity_discovery_items
            where source_url = ${parsedProposal.canonicalUrl}
              and edition_identifier = ${parsedProposal.editionIdentifier}
              and source_item_key <> ${key}
            limit 1
          `)).length > 0
        : false;
      if (duplicate) {
        const rows = resultRows(await db.execute(sql`
          update opportunity_discovery_items
          set status = 'invalid_output'::opportunity_discovery_item_status,
              error_code = 'DUPLICATE_URL_EDITION',
              proposal = null,
              is_complete = false,
              model_completed_at = ${now.toISOString()}::timestamptz,
              updated_at = ${now.toISOString()}::timestamptz
          where source_item_key = ${key}
            and status = 'processing'::opportunity_discovery_item_status
          returning id
        `));
        if (rows.length !== 1) throw new Error("No se guardó el duplicado detectado.");
        return;
      }
      const rows = resultRows(await db.execute(sql`
        update opportunity_discovery_items
        set status = 'needs_review'::opportunity_discovery_item_status,
            proposal = ${JSON.stringify(parsedProposal)}::jsonb,
            edition_identifier = ${parsedProposal.editionIdentifier},
            is_complete = ${isComplete},
            error_code = null,
            model_completed_at = ${now.toISOString()}::timestamptz,
            updated_at = ${now.toISOString()}::timestamptz
        where source_item_key = ${key}
          and status = 'processing'::opportunity_discovery_item_status
        returning id
      `));
      if (rows.length !== 1) throw new Error("No se guardó la propuesta de descubrimiento.");
    },

    async markItemError(itemKey, status, errorCode, now) {
      const key = z.string().regex(/^[0-9a-f]{64}$/).parse(itemKey);
      const code = errorCodeSchema.parse(errorCode);
      const rows = resultRows(await db.execute(sql`
        update opportunity_discovery_items
        set status = ${status}::opportunity_discovery_item_status,
            error_code = ${code},
            proposal = null,
            is_complete = false,
            checkpoint_at = ${now.toISOString()}::timestamptz,
            model_completed_at = ${now.toISOString()}::timestamptz,
            updated_at = ${now.toISOString()}::timestamptz
        where source_item_key = ${key}
          and status = 'processing'::opportunity_discovery_item_status
        returning id
      `));
      if (rows.length !== 1) throw new Error("No se guardó el checkpoint de error del candidato.");
    },
  };

  const searchCache: OpportunityDiscoverySearchCache = {
    async read(searchKey) {
      const key = z.enum(opportunityDiscoverySearchTerms).parse(searchKey);
      const [row] = resultRows(await db.execute(sql`
        select etag, last_modified from opportunity_discovery_search_cache
        where search_key = ${key}
        limit 1
      `));
      return row
        ? { etag: nullableText(row.etag), lastModified: nullableText(row.last_modified) }
        : null;
    },
    async write(searchKey, etag, lastModified) {
      const key = z.enum(opportunityDiscoverySearchTerms).parse(searchKey);
      const validValidator = z.string().max(512).refine((value) => !/[\r\n]/.test(value)).nullable();
      const safeEtag = validValidator.parse(etag);
      const safeLastModified = validValidator.parse(lastModified);
      const rows = resultRows(await db.execute(sql`
        insert into opportunity_discovery_search_cache (search_key, etag, last_modified, checked_at)
        values (${key}, ${safeEtag}, ${safeLastModified}, now())
        on conflict (search_key) do update set
          etag = coalesce(excluded.etag, opportunity_discovery_search_cache.etag),
          last_modified = coalesce(excluded.last_modified, opportunity_discovery_search_cache.last_modified),
          checked_at = excluded.checked_at
        returning search_key
      `));
      if (rows.length !== 1) throw new Error("No se guardaron los validadores HTTP del catálogo.");
    },
  };

  return { ...store, searchCache };
}

export type OpportunityDiscoveryReview = {
  sourceKey: string;
  sourceUrl: string;
  title: string;
  license: string;
  sourceExcerpt: string;
  status: StoredDiscoveryItem["status"];
  proposal: GeminiOpportunityProposal | null;
  isComplete: boolean;
  errorCode: string | null;
  updatedAt: Date;
};

export async function listOpportunityDiscoveryReviews(
  db: SqlExecutor,
): Promise<{ kind: "unconfigured" } | { kind: "ready"; reviews: OpportunityDiscoveryReview[] }> {
  const [relation] = resultRows(await db.execute(sql`
    select to_regclass('public.opportunity_discovery_items') as relation_name
  `));
  if (relation?.relation_name === null || relation?.relation_name === undefined) {
    return { kind: "unconfigured" };
  }
  const rows = resultRows(await db.execute(sql`
    select source_key, source_url, title, license, source_excerpt, status,
      proposal, is_complete, error_code, updated_at
    from opportunity_discovery_items
    order by updated_at desc, id desc
    limit 100
  `));
  const reviews = rows.map((row): OpportunityDiscoveryReview => {
    if (
      typeof row.source_key !== "string"
      || typeof row.source_url !== "string"
      || typeof row.title !== "string"
      || typeof row.license !== "string"
      || typeof row.source_excerpt !== "string"
      || (row.status !== "pending" && row.status !== "processing"
        && row.status !== "needs_review" && row.status !== "blocked_quota"
        && row.status !== "timed_out" && row.status !== "invalid_output")
      || typeof row.is_complete !== "boolean"
    ) {
      throw new Error("La fila de revisión de descubrimiento no tiene el formato esperado.");
    }
    assertOfficialUrl(row.source_url);
    const proposal = row.proposal === null || row.proposal === undefined
      ? null
      : geminiOpportunityProposalSchema.parse(row.proposal);
    return {
      sourceKey: row.source_key,
      sourceUrl: row.source_url,
      title: row.title,
      license: row.license,
      sourceExcerpt: row.source_excerpt,
      status: row.status,
      proposal,
      isComplete: row.is_complete,
      errorCode: nullableText(row.error_code),
      updatedAt: dateValue(row.updated_at, "updated_at"),
    };
  });
  return { kind: "ready", reviews };
}
