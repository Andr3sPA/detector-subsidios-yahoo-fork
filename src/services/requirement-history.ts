import type { OfficialRequirement } from "./round-facts";

export type RequirementVersion = {
  id: number;
  verifiedAt: Date | null;
  requirements: OfficialRequirement[];
  sourceUrl: string;
};

export function describeRequirementHistory(versions: readonly RequirementVersion[]) {
  return versions.map((version, index) => {
    const previous = versions[index - 1];
    const previousById = new Map((previous?.requirements ?? []).map((requirement) => [requirement.id, requirement]));
    const currentById = new Map(version.requirements.map((requirement) => [requirement.id, requirement]));
    const added = previous
      ? version.requirements.filter((requirement) => !previousById.has(requirement.id))
      : [];
    const removed = previous
      ? previous.requirements.filter((requirement) => !currentById.has(requirement.id))
      : [];
    const changed = previous ? version.requirements.flatMap((requirement) => {
      const oldRequirement = previousById.get(requirement.id);
      return oldRequirement && (
        oldRequirement.question !== requirement.question
        || oldRequirement.explanation !== requirement.explanation
      ) ? [{ from: oldRequirement, to: requirement }] : [];
    }) : [];

    return {
      version,
      initial: index === 0,
      sourceChanged: previous !== undefined && previous.sourceUrl !== version.sourceUrl,
      added,
      removed,
      changed,
    };
  });
}
