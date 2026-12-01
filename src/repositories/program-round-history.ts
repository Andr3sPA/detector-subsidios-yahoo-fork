import { and, asc, eq } from "drizzle-orm";
import type { connectDatabase } from "../db";
import { dataSources, programRoundVersions, programs } from "../db/schema";

export async function listProgramRoundHistory(
  db: Pick<ReturnType<typeof connectDatabase>, "select">,
  programSlug: string,
  edition: string,
) {
  return db.select({
    id: programRoundVersions.id,
    verifiedAt: programRoundVersions.verifiedAt,
    opensOn: programRoundVersions.opensOn,
    opensAt: programRoundVersions.opensAt,
    closesAt: programRoundVersions.closesAt,
    closesOn: programRoundVersions.closesOn,
    publishedOn: programRoundVersions.publishedOn,
    benefitType: programRoundVersions.benefitType,
    sourceUrl: dataSources.canonicalUrl,
  }).from(programRoundVersions)
    .innerJoin(programs, eq(programs.id, programRoundVersions.programId))
    .innerJoin(dataSources, eq(dataSources.id, programRoundVersions.sourceId))
    .where(and(
      eq(programs.slug, programSlug),
      eq(programRoundVersions.edition, edition),
    ))
    .orderBy(asc(programRoundVersions.id));
}
