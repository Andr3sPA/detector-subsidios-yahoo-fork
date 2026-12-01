import { sql, type SQL } from "drizzle-orm";
import type { programBenefitType } from "../db/schema";
import type { Coverage, OfficialRequirement } from "../services/round-facts";

type Round = {
  entitySlug: string; entityName: string; entityUrl: string;
  programId: string; programName: string; edition: string;
  sourceUrl: string; format: "html" | "pdf";
  startsOn: string; opensAt?: string; publishedOn: string;
  coverage?: readonly Coverage[];
  financingText?: string;
  requirements?: readonly OfficialRequirement[];
  benefitType: (typeof programBenefitType.enumValues)[number];
} & ({ closesAt: string; closesOn: null } | { closesAt: null; closesOn: string });

export type RoundWriteMode = "upsert" | "insert";

type SqlExecutor = { execute: (query: SQL) => PromiseLike<unknown> };

export async function saveOfficialRound(
  db: SqlExecutor,
  verifiedAt: Date,
  round: Round,
  mode: RoundWriteMode = "upsert",
) {
  const coverage = round.coverage ? [...round.coverage].sort() : undefined;
  if (coverage && (coverage.length === 0 || new Set(coverage).size !== coverage.length)) {
    throw new Error("La cobertura debe contener territorios únicos.");
  }
  const financingText = round.financingText?.trim();
  if (financingText === "") throw new Error("El texto de financiación debe ser verificable y no vacío.");
  const requirements = round.requirements?.map(({ id, question, explanation }) => ({
    id: id.trim(),
    question: question.trim(),
    explanation: explanation.trim(),
  }));
  if (requirements?.some(({ id, question, explanation }) => !id || !question || !explanation)
    || (requirements && new Set(requirements.map(({ id }) => id)).size !== requirements.length)) {
    throw new Error("Los requisitos oficiales deben tener identificadores únicos y texto verificable.");
  }
  const requirementsJson = requirements === undefined ? undefined : JSON.stringify(requirements);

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
    , updated_round as (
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
      where ${mode === "upsert"} and
        (program_rounds.source_id, program_rounds.opens_on, program_rounds.opens_at, program_rounds.closes_at,
          program_rounds.closes_on, program_rounds.published_on, program_rounds.benefit_type)
        is distinct from
        (excluded.source_id, excluded.opens_on, excluded.opens_at, excluded.closes_at,
          excluded.closes_on, excluded.published_on, excluded.benefit_type)
      returning program_id, edition, source_id, opens_on, opens_at, closes_at, closes_on, published_on, benefit_type
    ), coverage_round as (
      select program_id, edition, source_id
      from updated_round
      where ${coverage !== undefined}
      union all
      select rounds.program_id, rounds.edition, rounds.source_id
      from program_rounds rounds
      inner join programs on programs.id = rounds.program_id
      where programs.slug = ${round.programId} and rounds.edition = ${round.edition}
        and not exists (select 1 from updated_round)
        and ${mode === "upsert" && coverage !== undefined}
    ), coverage_version as (
      insert into program_round_coverage_versions (program_id, edition, source_id, verified_at, coverage)
      select coverage_round.program_id, coverage_round.edition, coverage_round.source_id,
        ${verifiedAt.toISOString()}::timestamptz, ${JSON.stringify(coverage ?? [])}::jsonb
      from coverage_round
      where (
        select previous.source_id from program_round_coverage_versions previous
        where previous.program_id = coverage_round.program_id and previous.edition = coverage_round.edition
        order by previous.id desc limit 1
      ) is distinct from coverage_round.source_id
      or (
        select previous.coverage from program_round_coverage_versions previous
        where previous.program_id = coverage_round.program_id and previous.edition = coverage_round.edition
        order by previous.id desc limit 1
      ) is distinct from ${JSON.stringify(coverage ?? [])}::jsonb
      returning id
    ), financing_round as (
      select program_id, edition, source_id
      from updated_round
      where ${financingText !== undefined}
      union all
      select rounds.program_id, rounds.edition, rounds.source_id
      from program_rounds rounds
      inner join programs on programs.id = rounds.program_id
      where programs.slug = ${round.programId} and rounds.edition = ${round.edition}
        and not exists (select 1 from updated_round)
        and ${mode === "upsert" && financingText !== undefined}
    ), financing_version as (
      insert into program_round_financing_versions (program_id, edition, source_id, verified_at, financing_text)
      select financing_round.program_id, financing_round.edition, financing_round.source_id,
        ${verifiedAt.toISOString()}::timestamptz, ${financingText ?? null}
      from financing_round
      where ${financingText !== undefined}
        and (
          (
            select previous.source_id from program_round_financing_versions previous
            where previous.program_id = financing_round.program_id and previous.edition = financing_round.edition
            order by previous.id desc limit 1
          ) is distinct from financing_round.source_id
          or (
            select previous.financing_text from program_round_financing_versions previous
            where previous.program_id = financing_round.program_id and previous.edition = financing_round.edition
            order by previous.id desc limit 1
          ) is distinct from ${financingText ?? null}
        )
      returning id
    ), requirement_round as (
      select program_id, edition, source_id
      from updated_round
      where ${requirements !== undefined}
      union all
      select rounds.program_id, rounds.edition, rounds.source_id
      from program_rounds rounds
      inner join programs on programs.id = rounds.program_id
      where programs.slug = ${round.programId} and rounds.edition = ${round.edition}
        and not exists (select 1 from updated_round)
        and ${mode === "upsert" && requirements !== undefined}
    ), requirement_version as (
      insert into program_round_requirement_versions (program_id, edition, source_id, verified_at, requirements)
      select requirement_round.program_id, requirement_round.edition, requirement_round.source_id,
        ${verifiedAt.toISOString()}::timestamptz, ${requirementsJson ?? "[]"}::jsonb
      from requirement_round
      where ${requirements !== undefined}
        and (
          (
            select previous.source_id from program_round_requirement_versions previous
            where previous.program_id = requirement_round.program_id and previous.edition = requirement_round.edition
            order by previous.id desc limit 1
          ) is distinct from requirement_round.source_id
          or (
            select previous.requirements from program_round_requirement_versions previous
            where previous.program_id = requirement_round.program_id and previous.edition = requirement_round.edition
            order by previous.id desc limit 1
          ) is distinct from ${requirementsJson ?? "[]"}::jsonb
        )
      returning id
    )
    insert into program_round_versions (program_id, edition, source_id, verified_at, opens_on, opens_at, closes_at, closes_on, published_on, benefit_type)
    select program_id, edition, source_id, ${verifiedAt.toISOString()}::timestamptz,
      opens_on, opens_at, closes_at, closes_on, published_on, benefit_type
    from updated_round
  `);
}
