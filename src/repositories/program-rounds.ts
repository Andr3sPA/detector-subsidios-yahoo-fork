import { and, asc, desc, eq, gte, inArray, isNull, lt, lte, or, sql, type SQLWrapper } from "drizzle-orm";
import type { connectDatabase } from "../db";
import { directoryPageSize, type DirectoryFilters, type DirectoryStatus, type RoundScope } from "../services/directory-filters";
import { colombianDay } from "../services/round-display";
import { findRoundsByAudience, matchesCoverage, roundFacts } from "../services/round-facts";
import { dataSources, governmentEntities, programRounds, programs } from "../db/schema";

export function getRoundStatus(
  round: { opensOn: string; opensAt?: Date | null; closesAt: Date | null; closesOn?: string | null },
  asOf: Date,
): DirectoryStatus {
  const today = colombianDay(asOf);
  if (round.closesAt && asOf >= round.closesAt) return "closed";
  if (round.closesOn && today > round.closesOn) return "closed";
  if (round.opensAt && asOf < round.opensAt) return "scheduled";
  if (round.closesOn === today) return "closing_day";
  if (round.opensAt) return "open";
  if (today < round.opensOn) return "scheduled";
  if (today === round.opensOn) return "opening_day";
  return "open";
}

function selectRounds(db: Pick<ReturnType<typeof connectDatabase>, "select">) {
  return db.select({
    programSlug: programs.slug,
    programName: programs.name,
    entityName: governmentEntities.name,
    edition: programRounds.edition,
    opensOn: programRounds.opensOn,
    opensAt: programRounds.opensAt,
    closesAt: programRounds.closesAt,
    closesOn: programRounds.closesOn,
    publishedOn: programRounds.publishedOn,
    benefitType: programRounds.benefitType,
    sourceUrl: dataSources.canonicalUrl,
    lastVerifiedAt: dataSources.lastVerifiedAt,
  }).from(programRounds)
    .innerJoin(programs, eq(programs.id, programRounds.programId))
    .innerJoin(governmentEntities, eq(governmentEntities.id, programs.entityId))
    .innerJoin(dataSources, eq(dataSources.id, programRounds.sourceId));
}

export async function hasPublishedProgramRounds(
  db: Pick<ReturnType<typeof connectDatabase>, "select">,
  asOf: Date,
) {
  const [round] = await selectRounds(db)
    .where(lte(programRounds.publishedOn, colombianDay(asOf)))
    .limit(1);
  return Boolean(round);
}

export function selectProgramRound(
  db: Pick<ReturnType<typeof connectDatabase>, "select">,
  programSlug: string,
  edition: string,
  asOf: Date,
) {
  return selectRounds(db).where(and(
    eq(programs.slug, programSlug),
    eq(programRounds.edition, edition),
    lte(programRounds.publishedOn, colombianDay(asOf)),
  )).limit(1);
}

function spanishSearchKey(value: SQLWrapper | string) {
  return sql`translate(normalize(${value}), 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunAEIOUUN')`;
}

function roundScope({ topic, territory }: RoundScope = {}) {
  if (!topic && !territory) return undefined;
  const matches = roundFacts.filter((round) =>
    (!topic || topic === round.topic) && (!territory || matchesCoverage(round.territories, territory)),
  );
  if (matches.length === 0) return null;
  return or(...matches.map((round) => and(eq(programs.slug, round.programSlug), eq(programRounds.edition, round.edition))));
}

export async function listProgramRounds(
  db: Pick<ReturnType<typeof connectDatabase>, "select">,
  asOf: Date,
  filters?: DirectoryFilters,
) {
  const today = colombianDay(asOf);
  const terms = new Set(filters?.query.match(/\S+/g));
  const patterns = Array.from(terms, (term) => spanishSearchKey(`%${term.replace(/[\\%_]/g, (character) => "\\" + character)}%`));
  const searchText = spanishSearchKey(sql`concat_ws(' ', ${programs.name}, ${governmentEntities.name}, ${programRounds.edition})`);
  const audienceMatches = findRoundsByAudience(filters?.query ?? "");
  const audienceSearch = audienceMatches.length
    ? or(...audienceMatches.map((round) => and(
      eq(programs.slug, round.programSlug),
      eq(programRounds.edition, round.edition),
    )))
    : undefined;
  const textSearch = patterns.length
    ? or(sql`${searchText} ilike all (array[${sql.join(patterns, sql`, `)}])`, audienceSearch)
    : undefined;
  const status = sql`case
    when ${programRounds.closesAt} <= ${asOf.toISOString()}::timestamptz or ${programRounds.closesOn} < ${today}::date then 'closed'
    when ${programRounds.opensAt} > ${asOf.toISOString()}::timestamptz then 'scheduled'
    when ${programRounds.closesOn} = ${today}::date then 'closing_day'
    when ${programRounds.opensAt} is not null then 'open'
    when ${programRounds.opensOn} > ${today}::date then 'scheduled'
    when ${programRounds.opensOn} = ${today}::date then 'opening_day'
    else 'open'
  end`;
  const scope = roundScope(filters);
  if (scope === null) return [];
  const dateRange = filters?.dateFrom || filters?.dateTo
    ? or(
      and(
        filters.dateFrom ? gte(programRounds.opensOn, sql`${filters.dateFrom}::date`) : undefined,
        filters.dateTo ? lte(programRounds.opensOn, sql`${filters.dateTo}::date`) : undefined,
      ),
      and(
        isNull(programRounds.closesAt),
        filters.dateFrom ? gte(programRounds.closesOn, filters.dateFrom) : undefined,
        filters.dateTo ? lte(programRounds.closesOn, filters.dateTo) : undefined,
      ),
      and(
        filters.dateFrom ? gte(programRounds.closesAt, sql`(${filters.dateFrom}::date::timestamp at time zone 'America/Bogota')`) : undefined,
        filters.dateTo ? lt(programRounds.closesAt, sql`((${filters.dateTo}::date + 1)::timestamp at time zone 'America/Bogota')`) : undefined,
      ),
    )
    : undefined;
  const accepting = filters?.status === "accepting";
  const deadline = filters?.sort === "deadline_asc" || (!filters?.sort && accepting)
    ? asc(sql`coalesce(${programRounds.closesAt}, ((${programRounds.closesOn} + 1)::timestamp at time zone 'America/Bogota') - interval '1 microsecond')`)
    : desc(sql`coalesce(${programRounds.closesAt}, ${programRounds.closesOn}::timestamp at time zone 'America/Bogota')`);
  const order = filters?.sort === "name"
    ? [asc(programs.name), asc(programs.slug), asc(programRounds.edition)]
    : [deadline, asc(programs.slug), asc(programRounds.edition)];
  const rounds = await selectRounds(db)
    .where(and(
      lte(programRounds.publishedOn, today),
      textSearch,
      accepting ? inArray(status, ["open", "closing_day"]) : filters?.status ? eq(status, filters.status) : undefined,
      filters?.benefitType ? eq(programRounds.benefitType, filters.benefitType) : undefined,
      scope,
      dateRange,
    ))
    .orderBy(...order)
    .limit(directoryPageSize + (filters ? 1 : 0))
    .offset(((filters?.page ?? 1) - 1) * directoryPageSize);

  return rounds.map((round) => ({ ...round, status: getRoundStatus(round, asOf) }));
}

export async function listCalendarRounds(
  db: Pick<ReturnType<typeof connectDatabase>, "select">,
  asOf: Date,
  start: string,
  end: string,
  filters?: RoundScope,
) {
  const scope = roundScope(filters);
  if (scope === null) return [];
  const closingStart = sql`(${start}::date::timestamp at time zone 'America/Bogota')`;
  const closingEnd = sql`(${end}::date::timestamp at time zone 'America/Bogota')`;
  return selectRounds(db).where(and(
    lte(programRounds.publishedOn, colombianDay(asOf)),
    scope,
    or(
      and(gte(programRounds.opensOn, start), lt(programRounds.opensOn, end)),
      and(gte(programRounds.closesOn, start), lt(programRounds.closesOn, end)),
      and(gte(programRounds.closesAt, closingStart), lt(programRounds.closesAt, closingEnd)),
    ),
  ));
}
