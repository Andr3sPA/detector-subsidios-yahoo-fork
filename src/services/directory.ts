import { connectDatabase } from "../db";
import { listProgramRounds } from "../repositories/program-rounds";

export async function loadDirectory(asOf = new Date()) {
  if (!process.env.DATABASE_URL?.trim()) return { kind: "empty" } as const;

  try {
    const rounds = await listProgramRounds(connectDatabase(), asOf);
    if (rounds.length === 0) return { kind: "empty" } as const;
    return { kind: "ready", rounds } as const;
  } catch {
    return { kind: "unavailable" } as const;
  }
}
