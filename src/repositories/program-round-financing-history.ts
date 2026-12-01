import { and, asc, eq } from "drizzle-orm";
import type { connectDatabase } from "../db";
import { dataSources, programRoundFinancingVersions, programs } from "../db/schema";

export async function listProgramRoundFinancingHistory(
  db: Pick<ReturnType<typeof connectDatabase>, "select">,
  programSlug: string,
  edition: string,
) {
  return db.select({
    id: programRoundFinancingVersions.id,
    verifiedAt: programRoundFinancingVersions.verifiedAt,
    financingText: programRoundFinancingVersions.financingText,
    sourceUrl: dataSources.canonicalUrl,
  }).from(programRoundFinancingVersions)
    .innerJoin(programs, eq(programs.id, programRoundFinancingVersions.programId))
    .innerJoin(dataSources, eq(dataSources.id, programRoundFinancingVersions.sourceId))
    .where(and(
      eq(programs.slug, programSlug),
      eq(programRoundFinancingVersions.edition, edition),
    ))
    .orderBy(asc(programRoundFinancingVersions.id));
}
