import { and, desc, eq, ilike, lte, or, sql } from "drizzle-orm";
import type { connectDatabase } from "../db";
import { directoryPageSize, type DirectoryFilters, type DirectoryStatus } from "../services/directory-filters";
import { roundFacts } from "../services/round-facts";
import { dataSources, governmentEntities, programRounds, programs } from "../db/schema";

const bogotaDate = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit",
});

export function getRoundStatus(
  round: { opensOn: string; closesAt: Date | null; closesOn?: string | null },
  asOf: Date,
): DirectoryStatus {
  const today = bogotaDate.format(asOf);
  if (round.closesAt && asOf >= round.closesAt) return "closed";
  if (round.closesOn && today > round.closesOn) return "closed";
  if (round.closesOn === today) return "closing_day";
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

export async function findProgramRound(
  db: Pick<ReturnType<typeof connectDatabase>, "select">,
  programSlug: string,
  edition: string,
  asOf: Date,
) {
  const [round] = await selectRounds(db).where(and(
    eq(programs.slug, programSlug),
    eq(programRounds.edition, edition),
    lte(programRounds.publishedOn, bogotaDate.format(asOf)),
  )).limit(1);
  return round ? { ...round, status: getRoundStatus(round, asOf) } : null;
}

export async function listProgramRounds(
  db: Pick<ReturnType<typeof connectDatabase>, "select">,
  asOf: Date,
  filters?: DirectoryFilters,
) {
  const today = bogotaDate.format(asOf);
  const pattern = filters?.query ? `%${filters.query.replace(/[\\%_]/g, (character) => "\\" + character)}%` : undefined;
  const status = sql`case
    when ${programRounds.closesAt} <= ${asOf.toISOString()}::timestamptz or ${programRounds.closesOn} < ${today}::date then 'closed'
    when ${programRounds.closesOn} = ${today}::date then 'closing_day'
    when ${programRounds.opensOn} > ${today}::date then 'scheduled'
    when ${programRounds.opensOn} = ${today}::date then 'opening_day'
    else 'open'
  end`;
  const matches = filters?.topic || filters?.territory ? roundFacts.filter((round) =>
    (!filters.topic || filters.topic === round.topic) &&
    (!filters.territory || filters.territory === round.territory),
  ) : undefined;
  if (matches?.length === 0) return [];
  const rounds = await selectRounds(db)
    .where(and(
      lte(programRounds.publishedOn, today),
      pattern ? or(ilike(programs.name, pattern), ilike(governmentEntities.name, pattern), ilike(programRounds.edition, pattern)) : undefined,
      filters?.status ? eq(status, filters.status) : undefined,
      filters?.benefitType ? eq(programRounds.benefitType, filters.benefitType) : undefined,
      matches ? or(...matches.map((round) => and(eq(programs.slug, round.programSlug), eq(programRounds.edition, round.edition)))) : undefined,
    ))
    .orderBy(desc(sql`coalesce(${programRounds.closesAt}, ${programRounds.closesOn}::timestamp at time zone 'America/Bogota')`), programs.slug, programRounds.edition)
    .limit(directoryPageSize + (filters ? 1 : 0))
    .offset(((filters?.page ?? 1) - 1) * directoryPageSize);

  return rounds.map((round) => ({ ...round, status: getRoundStatus(round, asOf) }));
}
