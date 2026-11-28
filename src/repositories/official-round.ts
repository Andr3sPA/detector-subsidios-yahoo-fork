import { sql } from "drizzle-orm";
import type { connectDatabase } from "../db";
import type { programBenefitType } from "../db/schema";

type Round = {
  entitySlug: string; entityName: string; entityUrl: string;
  programId: string; programName: string; edition: string;
  sourceUrl: string; format: "html" | "pdf";
  startsOn: string; opensAt?: string; publishedOn: string;
  benefitType: (typeof programBenefitType.enumValues)[number];
} & ({ closesAt: string; closesOn: null } | { closesAt: null; closesOn: string });

export type RoundWriteMode = "upsert" | "insert";

export async function saveOfficialRound(
  db: Pick<ReturnType<typeof connectDatabase>, "execute">,
  verifiedAt: Date,
  round: Round,
  mode: RoundWriteMode = "upsert",
) {
  await db.execute(sql`
    with entity as (
      insert into government_entities (slug, name, official_url)
      values (${round.entitySlug}, ${round.entityName}, ${round.entityUrl})
      on conflict (slug) do update set name = excluded.name
      returning id
    ), source as (
      insert into data_sources (entity_id, canonical_url, format, last_verified_at)
      select id, ${round.sourceUrl}, ${round.format}, ${verifiedAt.toISOString()}::timestamptz from entity
      on conflict (canonical_url) do update
        set last_verified_at = greatest(data_sources.last_verified_at, excluded.last_verified_at)
      returning id
    ), program as (
      insert into programs (entity_id, slug, name)
      select id, ${round.programId}, ${round.programName} from entity
      on conflict (slug) do update set name = excluded.name
      returning id
    )
    insert into program_rounds (program_id, edition, source_id, opens_on, opens_at, closes_at, closes_on, published_on, benefit_type)
    select program.id, ${round.edition}, source.id, ${round.startsOn}::date,
      ${round.opensAt ?? null}::timestamptz, ${round.closesAt}::timestamptz, ${round.closesOn}::date, ${round.publishedOn}::date, ${round.benefitType}::program_benefit_type
    from program cross join source
    on conflict (program_id, edition) do update set
      source_id = excluded.source_id,
      opens_on = excluded.opens_on,
      opens_at = excluded.opens_at,
      closes_at = excluded.closes_at,
      closes_on = excluded.closes_on,
      published_on = excluded.published_on,
      benefit_type = excluded.benefit_type
    where ${mode === "upsert"}
  `);
}
