import { sql, type SQL } from "drizzle-orm";
import { inderSource } from "../services/sources/inder";

type SqlExecutor = { execute: (query: SQL) => PromiseLike<unknown> };

export type InderOffer = {
  rowId: string;
  offerId: string;
  offerCode: string;
  project: string;
  strategy: string | null;
  activityStartsOn: string | null;
  activityEndsOn: string | null;
  providerStatus: string | null;
  discipline: string | null;
  comuna: string | null;
};

function isRow(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function resultRows(result: unknown): Record<string, unknown>[] {
  if (Array.isArray(result)) return result.filter(isRow);
  if (isRow(result) && Array.isArray(result.rows)) return result.rows.filter(isRow);
  throw new Error("La base de datos devolvió un resultado inesperado al registrar INDER.");
}

export async function registerInderSource(db: SqlExecutor) {
  const result = await db.execute(sql`
    with entity as (
      insert into government_entities (name, slug, official_url)
      values (
        ${inderSource.publisher},
        'instituto-de-deportes-y-recreacion-de-medellin',
        ${inderSource.url}
      )
      on conflict (slug) do update set slug = excluded.slug
      returning id
    ), registered_source as (
      insert into data_sources (entity_id, canonical_url, format, license, last_verified_at)
      select id, ${inderSource.url}, 'soda', ${inderSource.license}, null
      from entity
      on conflict (canonical_url) do update set
        format = excluded.format,
        license = excluded.license
      where data_sources.entity_id = excluded.entity_id
      returning id
    )
    select id from registered_source
  `);
  const [source] = resultRows(result);
  const sourceId = Number(source?.id);
  if (!Number.isSafeInteger(sourceId) || sourceId < 1) {
    throw new Error("No se pudo registrar la fuente SODA licenciada del INDER.");
  }
  return sourceId;
}

export async function upsertInderOfferRecords(
  db: SqlExecutor,
  input: { sourceId: number; offers: InderOffer[]; verifiedAt: Date },
) {
  if (!Number.isSafeInteger(input.sourceId) || input.sourceId < 1) {
    throw new Error("El identificador de fuente debe ser un entero positivo.");
  }
  if (!Number.isFinite(input.verifiedAt.getTime())) {
    throw new Error("La fecha de verificación del INDER no es válida.");
  }
  if (new Set(input.offers.map(({ offerId }) => offerId)).size !== input.offers.length
    || new Set(input.offers.map(({ rowId }) => rowId)).size !== input.offers.length) {
    throw new Error("La página del INDER contiene identificadores repetidos.");
  }

  const values = input.offers.map((offer) => sql`(
    ${input.sourceId}::integer,
    ${offer.offerId},
    ${offer.rowId},
    ${offer.offerCode},
    ${offer.project},
    ${offer.strategy},
    ${offer.activityStartsOn}::date,
    ${offer.activityEndsOn}::date,
    ${offer.providerStatus},
    ${offer.discipline},
    ${offer.comuna},
    ${input.verifiedAt.toISOString()}::timestamptz
  )`);
  if (values.length > 0) {
    await db.execute(sql`
      with incoming (
        source_id, offer_id, socrata_row_id, offer_code, project, strategy,
        activity_starts_on, activity_ends_on, provider_status, discipline, comuna, verified_at
      ) as (values ${sql.join(values, sql`, `)}),
      changes as (
        select incoming.*,
          case when existing.offer_id is null then 'new' else 'changed' end as change_type
        from incoming
        left join inder_offer_records existing
          on existing.source_id = incoming.source_id
          and existing.offer_id = incoming.offer_id
        where existing.offer_id is null
          or existing.socrata_row_id is distinct from incoming.socrata_row_id
          or existing.offer_code is distinct from incoming.offer_code
          or existing.project is distinct from incoming.project
          or existing.strategy is distinct from incoming.strategy
          or existing.activity_starts_on is distinct from incoming.activity_starts_on
          or existing.activity_ends_on is distinct from incoming.activity_ends_on
          or existing.provider_status is distinct from incoming.provider_status
          or existing.discipline is distinct from incoming.discipline
          or existing.comuna is distinct from incoming.comuna
      ),
      logged_changes as (
        insert into inder_offer_versions (
          source_id, offer_id, change_type, verified_at, snapshot
        )
        select source_id, offer_id, change_type, verified_at,
          jsonb_build_object(
            'offerId', offer_id,
            'socrataRowId', socrata_row_id,
            'offerCode', offer_code,
            'project', project,
            'strategy', strategy,
            'activityStartsOn', activity_starts_on,
            'activityEndsOn', activity_ends_on,
            'providerStatus', provider_status,
            'discipline', discipline,
            'comuna', comuna
          )
        from changes
        on conflict (source_id, offer_id, verified_at) do nothing
        returning id
      ),
      upserted as (
        insert into inder_offer_records (
          source_id, offer_id, socrata_row_id, offer_code, project, strategy,
          activity_starts_on, activity_ends_on, provider_status, discipline, comuna, verified_at
        )
        select source_id, offer_id, socrata_row_id, offer_code, project, strategy,
          activity_starts_on, activity_ends_on, provider_status, discipline, comuna, verified_at
        from incoming
        on conflict (source_id, offer_id) do update set
          socrata_row_id = excluded.socrata_row_id,
          offer_code = excluded.offer_code,
          project = excluded.project,
          strategy = excluded.strategy,
          activity_starts_on = excluded.activity_starts_on,
          activity_ends_on = excluded.activity_ends_on,
          provider_status = excluded.provider_status,
          discipline = excluded.discipline,
          comuna = excluded.comuna,
          verified_at = greatest(inder_offer_records.verified_at, excluded.verified_at)
        returning offer_id
      )
      select count(*) from logged_changes
    `);
  }
  const updatedSource = await db.execute(sql`
    update data_sources
    set last_verified_at = greatest(last_verified_at, ${input.verifiedAt.toISOString()}::timestamptz)
    where id = ${input.sourceId}
    returning id
  `);
  if (resultRows(updatedSource).length !== 1) {
    throw new Error("No se actualizó la verificación de la fuente INDER.");
  }
  return input.offers.length;
}
