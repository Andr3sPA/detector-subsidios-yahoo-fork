export type FinancingVersion = {
  id: number;
  verifiedAt: Date | null;
  financingText: string;
  sourceUrl: string;
};

export type FinancingHistoryEntry = {
  version: FinancingVersion;
  initial: boolean;
  changed: boolean;
};

export function describeFinancingHistory(versions: readonly FinancingVersion[]): FinancingHistoryEntry[] {
  return versions.map((version, index) => {
    const previous = versions[index - 1];
    return {
      version,
      initial: index === 0,
      changed: previous !== undefined
        && (previous.financingText !== version.financingText || previous.sourceUrl !== version.sourceUrl),
    };
  });
}
