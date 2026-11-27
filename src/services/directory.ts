import { connectDatabase } from "../db";
import { listProgramRounds } from "../repositories/program-rounds";
import { directoryPageSize, type DirectoryFilters } from "./directory-filters";

export async function loadDirectory(filters?: DirectoryFilters, asOf = new Date()) {
  if (!process.env.DATABASE_URL?.trim()) return { kind: "empty" } as const;

  try {
    const rounds = await listProgramRounds(connectDatabase(), asOf, filters);
    if (rounds.length === 0) return { kind: "empty" } as const;
    return {
      kind: "ready",
      rounds: rounds.slice(0, directoryPageSize),
      hasNext: rounds.length > directoryPageSize,
    } as const;
  } catch {
    return { kind: "unavailable" } as const;
  }
}
