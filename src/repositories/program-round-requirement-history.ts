import { and, asc, eq } from "drizzle-orm";
import type { connectDatabase } from "../db";
import { dataSources, programRoundRequirementVersions, programs } from "../db/schema";

export async function listProgramRoundRequirementHistory(
  db: Pick<ReturnType<typeof connectDatabase>, "select">,
  programSlug: string,
  edition: string,
) {
  return db.select({
    id: programRoundRequirementVersions.id,
    verifiedAt: programRoundRequirementVersions.verifiedAt,
    requirements: programRoundRequirementVersions.requirements,
    sourceUrl: dataSources.canonicalUrl,
  }).from(programRoundRequirementVersions)
    .innerJoin(programs, eq(programs.id, programRoundRequirementVersions.programId))
    .innerJoin(dataSources, eq(dataSources.id, programRoundRequirementVersions.sourceId))
    .where(and(
      eq(programs.slug, programSlug),
      eq(programRoundRequirementVersions.edition, edition),
    ))
    .orderBy(asc(programRoundRequirementVersions.id));
}
