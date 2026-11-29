import type { Config } from "drizzle-kit";

// Never ship a default credential in the repository. Migrations/generation
// that need a database require DATABASE_URL to be supplied by the environment.
const databaseUrl = process.env.DATABASE_URL?.trim();

export default {
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  ...(databaseUrl ? { dbCredentials: { url: databaseUrl } } : {}),
} satisfies Config;
