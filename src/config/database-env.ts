import { z } from "zod";

const postgresUrl = z.string().trim().refine((value) => {
  try {
    const url = new URL(value);
    return ["postgres:", "postgresql:"].includes(url.protocol) &&
      Boolean(url.hostname && url.username && url.pathname.length > 1);
  } catch {
    return false;
  }
});

export function databaseUrl(env: Record<string, string | undefined>, purpose: "query" | "migration") {
  const direct = purpose === "migration" && Boolean(env.DATABASE_URL_UNPOOLED?.trim());
  const key = direct ? "DATABASE_URL_UNPOOLED" : "DATABASE_URL";
  const result = postgresUrl.safeParse(env[key]);
  if (!result.success) throw new Error(`Configura ${key} con una URL PostgreSQL válida.`);
  return result.data;
}
