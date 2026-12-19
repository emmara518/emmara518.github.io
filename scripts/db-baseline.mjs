/**
 * Baseline `drizzle.__drizzle_migrations` on a database the app created itself.
 *
 * The app builds its schema from `src/db/init-sql.ts` on boot, so a live
 * database already holds every table but has no migrations bookkeeping. Running
 * `drizzle-kit migrate` against it fails on the first statement of 0000 because
 * drizzle believes nothing has been applied.
 *
 * This script records the journal's own hashes as already applied, so a later
 * `drizzle-kit migrate` is a no-op instead of a failure. It never creates
 * application tables and never claims success it cannot show:
 *   - migrations table already has rows  -> no-op, prints "added 0"
 *   - database is empty (no app schema)  -> refuses, points at drizzle-kit
 *   - otherwise                          -> inserts one row per journal entry
 *
 *   PGLITE_DATA_DIR=./data/pglite node scripts/db-baseline.mjs
 *   node scripts/db-baseline.mjs --dir /tmp/pglite-copy
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";

const argDir = process.argv.indexOf("--dir");
const DATA_DIR = argDir > -1 ? process.argv[argDir + 1] : process.env.PGLITE_DATA_DIR || "./data/pglite";
const FOLDER = process.env.MIGRATIONS_FOLDER || "drizzle";

const journal = JSON.parse(fs.readFileSync(path.join(FOLDER, "meta/_journal.json"), "utf8"));
if (!Array.isArray(journal.entries) || journal.entries.length === 0) {
  console.error(`no journal entries in ${FOLDER}/meta/_journal.json`);
  process.exit(2);
}

/* drizzle-orm/migrator reads the whole file and hashes it with sha256; the same
   hash here is what makes the recorded rows mean "this file is applied". */
const migrations = journal.entries.map((entry) => {
  const sql = fs.readFileSync(path.join(FOLDER, `${entry.tag}.sql`), "utf8");
  return {
    tag: entry.tag,
    hash: crypto.createHash("sha256").update(sql).digest("hex"),
    createdAt: entry.when,
  };
});

const db = new PGlite(DATA_DIR);
const one = async (sql) => (await db.query(sql)).rows[0];

try {
  const appSchema = await one(
    `select count(*)::int as n from information_schema.tables where table_schema = 'public'`,
  );
  const hasTable = await one(
    `select count(*)::int as n from information_schema.tables where table_schema = 'drizzle' and table_name = '__drizzle_migrations'`,
  );
  console.log(`database: ${DATA_DIR}`);
  console.log(`public tables: ${appSchema.n}`);
  console.log(`journal entries: ${migrations.length}`);

  if (hasTable.n > 0) {
    const applied = await one(`select count(*)::int as n from drizzle.__drizzle_migrations`);
    console.log(`migrations table already present with ${applied.n} row(s) — no-op, added 0`);
    if (applied.n === 0) {
      console.error("the migrations table exists but is empty; refusing to guess — inspect it first");
      process.exitCode = 1;
    }
  } else if (appSchema.n === 0) {
    console.error("empty database: nothing to baseline. Run `drizzle-kit migrate` to build it.");
    process.exitCode = 1;
  } else {
    await db.exec(`CREATE SCHEMA IF NOT EXISTS "drizzle";
CREATE TABLE IF NOT EXISTS "drizzle"."__drizzle_migrations" (
  id SERIAL PRIMARY KEY,
  hash text NOT NULL,
  created_at bigint
);`);
    let added = 0;
    for (const m of migrations) {
      const seen = await one(
        `select count(*)::int as n from drizzle.__drizzle_migrations where hash = '${m.hash}'`,
      );
      if (seen.n > 0) continue;
      await db.query(`insert into drizzle.__drizzle_migrations (hash, created_at) values ($1, $2)`, [
        m.hash,
        m.createdAt,
      ]);
      added += 1;
    }
    const total = await one(`select count(*)::int as n from drizzle.__drizzle_migrations`);
    console.log(`baselined ${added} of ${migrations.length} journal entries (table now holds ${total.n})`);
    if (added === 0) {
      console.error("nothing was recorded — refusing to report success");
      process.exitCode = 1;
    }
  }
} finally {
  await db.close();
}
