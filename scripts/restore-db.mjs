#!/usr/bin/env node
/**
 * DROS MATH — manual database restore from a backup artifact.
 *
 * This script NEVER runs automatically. It requires BOTH:
 *   --confirm
 *   RESTORE_CONFIRM=YES   (environment)
 *
 * Safety properties:
 *  - TLS certificate validation is always enabled for remote databases.
 *  - Optional provider CA via PGSSLROOTCERT or DATABASE_SSL_CA.
 *  - All writes run in one transaction; any failure triggers ROLLBACK.
 *  - The connection string / password is never printed.
 *  - It only upserts rows; it does NOT truncate or delete newer rows.
 *
 * Usage:
 *   node scripts/restore-db.mjs backups/<artifact>.json --confirm
 */
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import crypto from "node:crypto";
import pg from "pg";
import { safeConnectionString, buildSslConfig, redactError, targetIdentity } from "./lib/db-safety.mjs";

dotenv.config({
  path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", ".env.local"),
});

const { Client } = pg;

const file = process.argv[2];
if (!file) {
  console.error("Usage: node scripts/restore-db.mjs backups/<artifact>.json --confirm");
  process.exit(1);
}
if (!process.argv.includes("--confirm") || process.env.RESTORE_CONFIRM !== "YES") {
  console.error(
    "Restore is manual-only. Re-run with --confirm and RESTORE_CONFIRM=YES after reviewing the target.",
  );
  process.exit(1);
}

const raw = fs.readFileSync(file, "utf8");
const checksum = crypto.createHash("sha256").update(raw).digest("hex");
const expected = fs.existsSync(`${file}.sha256`)
  ? fs.readFileSync(`${file}.sha256`, "utf8").split(/\s+/)[0]
  : null;
if (!expected) {
  console.error("Missing checksum file — refusing to restore without integrity verification.");
  process.exit(1);
}
if (expected !== checksum) {
  console.error(`INTEGRITY CHECK FAILED — artifact checksum ${checksum} ≠ recorded ${expected}. Aborting.`);
  process.exit(1);
}
console.log("Integrity check passed:", checksum);

const dump = JSON.parse(raw);
if (dump.sensitive !== true) {
  console.error("Artifact is not marked sensitive; refusing to restore an unknown format.");
  process.exit(1);
}

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set — refusing to run.");
  process.exit(1);
}

let identity;
try {
  identity = targetIdentity(url);
} catch {
  console.error("DATABASE_URL is not a valid PostgreSQL URL — refusing to run.");
  process.exit(1);
}

console.log("RESTORE TARGET:", JSON.stringify(identity));

const order = JSON.parse(fs.readFileSync(new URL("../src/db/schema-order.json", import.meta.url), "utf8"));
const tables = Object.keys(dump.tables).sort((a, b) => {
  const ia = order.indexOf(a);
  const ib = order.indexOf(b);
  return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
});

let client;
try {
  client = new Client({
    connectionString: safeConnectionString(url),
    ssl: buildSslConfig(url),
    application_name: "dros-math-restore",
  });
  await client.connect();
  await client.query("BEGIN");
  try {
    for (const table of tables) {
      const rows = dump.tables[table];
      if (!rows.length) continue;
      const cols = Object.keys(rows[0]);
      const pkRes = await client.query(
        `SELECT a.attname FROM pg_index i
         JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = i.indkey[0]
         WHERE i.indrelid = $1::regclass AND i.indisprimary`,
        [`"${table}"`],
      );
      const pk = pkRes.rows[0]?.attname;
      const conflict = pk && cols.includes(pk) ? `("${pk}")` : undefined;
      let restored = 0;
      for (const row of rows) {
        const values = cols.map((c) => {
          const v = row[c];
          return v !== null && typeof v === "object" ? JSON.stringify(v) : v;
        });
        const placeholders = cols.map((_, i) => `$${i + 1}`).join(", ");
        const sql = conflict
          ? `INSERT INTO "${table}" (${cols.map((c) => `"${c}"`).join(", ")}) VALUES (${placeholders})
             ON CONFLICT ${conflict} DO UPDATE SET ${cols.map((c) => `"${c}" = EXCLUDED."${c}"`).join(", ")}`
          : `INSERT INTO "${table}" (${cols.map((c) => `"${c}"`).join(", ")}) VALUES (${placeholders}) ON CONFLICT DO NOTHING`;
        await client.query(sql, values);
        restored++;
      }
      console.log(`${table}: ${restored} rows restored`);
    }
    await client.query("COMMIT");
    console.log("RESTORE COMPLETE");
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // Preserve the original failure.
    }
    throw error;
  }
} catch (error) {
  console.error("RESTORE FAILED:", redactError(error));
  process.exitCode = 1;
} finally {
  if (client) {
    await client.end().catch(() => {});
  }
}
