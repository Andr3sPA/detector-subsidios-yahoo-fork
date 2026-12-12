import { unstable_cache } from "next/cache";
import { connectDatabase } from "../db";
import { countPublishedProgramRounds, getRoundStatus, listProgramRounds } from "../repositories/program-rounds";
import { directoryPageSize, type DirectoryFilters } from "./directory-filters";
import { colombianDay } from "./round-display";

const loadFirstDirectoryPage = unstable_cache(async (day: string) => {
  const rounds = await listProgramRounds(connectDatabase(), new Date(`${day}T00:00:00-05:00`), { query: "" });
  return rounds.map((round) => ({
    ...round,
    opensAt: round.opensAt?.toISOString() ?? null,
    closesAt: round.closesAt?.toISOString() ?? null,
    lastVerifiedAt: round.lastVerifiedAt?.toISOString() ?? null,
  }));
}, ["public-directory-first-page"], { revalidate: 120 });

export async function loadDirectory(filters?: DirectoryFilters, asOf = new Date()) {
  const emptyCounts = { total: 0, open: 0, closingToday: 0, upcoming: 0, recentlyClosed: 0 };
  if (!process.env.DATABASE_URL?.trim()) return { kind: "empty", counts: emptyCounts } as const;

  try {
    const db = connectDatabase();
    const filtered = filters?.query || filters?.status || filters?.benefitType || filters?.sort || filters?.topic || filters?.territory
      || filters?.dateFrom || filters?.dateTo || (filters?.page ?? 1) > 1;
    const countsPromise = countPublishedProgramRounds(db, asOf);
    const roundsPromise = filtered
      ? listProgramRounds(db, asOf, filters)
      : loadFirstDirectoryPage(colombianDay(asOf)).then((cachedRounds) => cachedRounds.map((round) => {
        const hydrated = {
          ...round,
          opensAt: round.opensAt ? new Date(round.opensAt) : null,
          closesAt: round.closesAt ? new Date(round.closesAt) : null,
          lastVerifiedAt: round.lastVerifiedAt ? new Date(round.lastVerifiedAt) : null,
        };
        return { ...hydrated, status: getRoundStatus(hydrated, asOf) };
      }));
    const [counts, rounds] = await Promise.all([countsPromise, roundsPromise]);
    if (rounds.length === 0) return { kind: "empty", counts } as const;
    return {
      kind: "ready",
      counts,
      rounds: rounds.slice(0, directoryPageSize),
      hasNext: rounds.length > directoryPageSize,
    } as const;
  } catch {
    return { kind: "unavailable" } as const;
  }
}
