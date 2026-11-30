import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
dotenv.config({ path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", ".env.local") });
import pg from "pg";
import { safeConnectionString, buildSslConfig } from "./lib/db-safety.mjs";

const c = new pg.Client({
  connectionString: safeConnectionString(process.env.DATABASE_URL),
  ssl: process.env.DATABASE_URL ? buildSslConfig(process.env.DATABASE_URL) : undefined,
});
await c.connect();
// Deactivate the RC smoke account created during this regression (probe hygiene)
const r = await c.query("UPDATE users SET is_active=false WHERE email='rc-smoke@dros-test.com' AND role='student' RETURNING email");
console.log("deactivated rc-smoke:", r.rows.length);
await c.end();
