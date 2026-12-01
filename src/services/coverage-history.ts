import type { Coverage } from "./round-facts";

type CoverageVersion = {
  id: number;
  verifiedAt: Date | null;
  coverage: Coverage[];
  sourceUrl: string;
};

export function describeCoverageHistory(versions: readonly CoverageVersion[]) {
  return versions.map((version, index) => {
    const previous = versions[index - 1];
    const previousCoverage = new Set(previous?.coverage ?? []);
    const currentCoverage = new Set(version.coverage);
    return {
      version,
      initial: index === 0,
      sourceChanged: previous !== undefined && previous.sourceUrl !== version.sourceUrl,
      added: version.coverage.filter((territory) => !previousCoverage.has(territory)),
      removed: (previous?.coverage ?? []).filter((territory) => !currentCoverage.has(territory)),
    };
  });
}
