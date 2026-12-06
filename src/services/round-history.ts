import { benefitTypeLabels, type DirectoryStatus } from "./directory-filters";
import { calendarDate, localDateTime } from "./round-display";

export type RoundVersion = {
  id: number;
  verifiedAt: Date | null;
  opensOn: string;
  opensAt: Date | null;
  closesAt: Date | null;
  closesOn: string | null;
  publishedOn: string;
  benefitType: keyof typeof benefitTypeLabels | null;
  sourceUrl: string;
};

type VersionChange = { field: string; from: string; to: string };
export type RoundHistoryEntry = { version: RoundVersion; initial: boolean; changes: VersionChange[] };
type VerifiedRoundVersion = RoundVersion & { verifiedAt: Date };

function hasVerificationTime(version: RoundVersion): version is VerifiedRoundVersion {
  return version.verifiedAt !== null;
}

export type RoundStatusTransition = {
  previousVersion: VerifiedRoundVersion;
  previousStatus: DirectoryStatus;
  version: VerifiedRoundVersion;
  status: DirectoryStatus;
};

function opening(version: RoundVersion) {
  return version.opensAt
    ? `${calendarDate(version.opensOn)}, ${localDateTime(version.opensAt)} (hora de Colombia)`
    : `${calendarDate(version.opensOn)} (hora por confirmar)`;
}

function closing(version: RoundVersion) {
  if (version.closesAt) return `${localDateTime(version.closesAt)} (hora de Colombia)`;
  return version.closesOn ? `${calendarDate(version.closesOn)} (hora por confirmar)` : "No publicado";
}

function benefit(version: RoundVersion) {
  return version.benefitType ? benefitTypeLabels[version.benefitType] : "No publicado";
}

function changed(field: string, from: string, to: string): VersionChange | null {
  return from === to ? null : { field, from, to };
}

export function describeRoundHistory(versions: readonly RoundVersion[]): RoundHistoryEntry[] {
  return versions.map((version, index) => {
    const previous = versions[index - 1];
    if (!previous) return { version, initial: true, changes: [] };
    const changes = [
      changed("Apertura", opening(previous), opening(version)),
      changed("Cierre", closing(previous), closing(version)),
      changed("Publicación o actualización oficial", calendarDate(previous.publishedOn), calendarDate(version.publishedOn)),
      changed("Tipo de beneficio", benefit(previous), benefit(version)),
    ].filter((change): change is VersionChange => change !== null);
    return { version, initial: false, changes };
  });
}

export function describeRoundStatusTransitions(
  versions: readonly RoundVersion[],
  statusAt: (version: RoundVersion, asOf: Date) => DirectoryStatus,
): RoundStatusTransition[] {
  const transitions: RoundStatusTransition[] = [];
  for (let index = 1; index < versions.length; index += 1) {
    const previousVersion = versions[index - 1];
    const version = versions[index];
    if (!hasVerificationTime(previousVersion) || !hasVerificationTime(version)) continue;

    const previousStatus = statusAt(previousVersion, previousVersion.verifiedAt);
    const status = statusAt(version, version.verifiedAt);
    if (previousStatus !== status) {
      transitions.push({ previousVersion, previousStatus, version, status });
    }
  }
  return transitions;
}
