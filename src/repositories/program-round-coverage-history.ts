import { and, asc, eq } from "drizzle-orm";
import type { connectDatabase } from "../db";
import { dataSources, programRoundCoverageVersions, programs } from "../db/schema";

export async function listProgramRoundCoverageHistory(
  db: Pick<ReturnType<typeof connectDatabase>, "select">,
  programSlug: string,
  edition: string,
) {
  return db.select({
    id: programRoundCoverageVersions.id,
    verifiedAt: programRoundCoverageVersions.verifiedAt,
    coverage: programRoundCoverageVersions.coverage,
    sourceUrl: dataSources.canonicalUrl,
  }).from(programRoundCoverageVersions)
    .innerJoin(programs, eq(programs.id, programRoundCoverageVersions.programId))
    .innerJoin(dataSources, eq(dataSources.id, programRoundCoverageVersions.sourceId))
    .where(and(
      eq(programs.slug, programSlug),
      eq(programRoundCoverageVersions.edition, edition),
    ))
    .orderBy(asc(programRoundCoverageVersions.id));
}
