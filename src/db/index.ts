import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { databaseUrl } from "../config/database-env";

export function connectDatabase() {
  return drizzle(neon(databaseUrl(process.env, "query")));
}
