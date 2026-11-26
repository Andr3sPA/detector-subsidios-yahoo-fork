import { loadEnvConfig } from "@next/env";
import { defineConfig } from "drizzle-kit";
import { databaseUrl } from "./src/config/database-env";

loadEnvConfig(process.cwd());
const migrating = process.argv.includes("migrate");

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  ...(migrating ? { dbCredentials: { url: databaseUrl(process.env, "migration") } } : {}),
});
