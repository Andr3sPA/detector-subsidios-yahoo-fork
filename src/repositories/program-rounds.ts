import { desc, eq, lte, sql } from "drizzle-orm";
import type { connectDatabase } from "../db";
import { dataSources, governmentEntities, programRounds, programs } from "../db/schema";

const bogotaDate = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit",
});

export function getRoundStatus(
  round: { opensOn: string; closesAt: Date | null; closesOn?: string | null },
  asOf: Date,
): "scheduled" | "opening_day" | "open" | "closing_day" | "closed" {
  const today = bogotaDate.format(asOf);
  if (round.closesAt && asOf >= round.closesAt) return "closed";
  if (round.closesOn && today > round.closesOn) return "closed";
  if (round.closesOn === today) return "closing_day";
  if (today < round.opensOn) return "scheduled";
  if (today === round.opensOn) return "opening_day";
  return "open";
}

export async function listProgramRounds(
  db: Pick<ReturnType<typeof connectDatabase>, "select">,
  asOf: Date,
) {
  const rounds = await db.select({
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
    .innerJoin(dataSources, eq(dataSources.id, programRounds.sourceId))
    .where(lte(programRounds.publishedOn, bogotaDate.format(asOf)))
    .orderBy(desc(sql`coalesce(${programRounds.closesAt}, ${programRounds.closesOn}::timestamp at time zone 'America/Bogota')`), programs.slug, programRounds.edition)
    .limit(25);

  return rounds.map((round) => ({ ...round, status: getRoundStatus(round, asOf) }));
}
