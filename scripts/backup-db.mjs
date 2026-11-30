#!/usr/bin/env node
/**
 * DROS MATH — logical database backup (read-only, consistent snapshot).
 *
 * Safety properties:
 *  - TLS certificate validation is always enabled for remote databases.
 *  - Optional provider CA via PGSSLROOTCERT or DATABASE_SSL_CA.
 *  - All table reads run in ONE `REPEATABLE READ READ ONLY` transaction.
 *  - ROLLBACK is guaranteed on any failure before the transaction commits.
 *  - The connection string / password is never printed.
 *  - The JSON artifact contains student/financial data; it is written with
 *    owner-only permissions and must never be committed or shared.
 *
 * Usage (set DATABASE_URL in the environment or .env.local):
 *   node scripts/backup-db.mjs
 *   BACKUP_DIR=backups node scripts/backup-db.mjs
 */
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import crypto from "node:crypto";
import pg from "pg";
import { safeConnectionString, buildSslConfig, redactError, targetIdentity, withConsistentReadOnlySnapshot } from "./lib/db-safety.mjs";

dotenv.config({
  path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", ".env.local"),
});

const { Client } = pg;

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

const outDir = process.env.BACKUP_DIR ?? "backups";
fs.mkdirSync(outDir, { recursive: true, mode: 0o700 });

let client;
try {
  client = new Client({
    connectionString: safeConnectionString(url),
    ssl: buildSslConfig(url),
    application_name: "dros-math-backup",
  });
  await client.connect();

  const dump = await withConsistentReadOnlySnapshot(client, async () => {
    const tablesRes = await client.query(`
      SELECT table_name FROM information_schema.tables
      WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
      ORDER BY table_name
    `);
    const tables = tablesRes.rows
      .map((r) => r.table_name)
      .filter((t) => t !== "rate_limit_hits");

    const data = {
      formatVersion: 2,
      generatedAt: new Date().toISOString(),
      sensitive: true,
      transaction: "REPEATABLE READ READ ONLY",
      target: {
        hostFingerprint: identity.hostFingerprint,
        database: identity.database,
        user: identity.user,
      },
      tables: {},
    };
    const counts = [];
    for (const table of tables) {
      // Identifier quoted defensively; names come from the catalog itself.
      const res = await client.query(`SELECT * FROM "${table}"`);
      data.tables[table] = res.rows;
      counts.push(`${table}:${res.rows.length}`);
    }
    return { data, counts };
  });

  const json = JSON.stringify(dump.data);
  const checksum = crypto.createHash("sha256").update(json).digest("hex");
  const stamp = dump.data.generatedAt.replace(/[:.]/g, "-");
  const file = path.join(outDir, `dros-math-backup-${stamp}.json`);
  fs.writeFileSync(file, json, { mode: 0o600 });
  fs.writeFileSync(`${file}.sha256`, `${checksum}  ${path.basename(file)}\n`, { mode: 0o600 });

  console.log("BACKUP TARGET:", JSON.stringify(identity));
  console.log("BACKUP CREATED:", file);
  console.log("TABLES:", dump.counts.join(" "));
  console.log("SHA256:", checksum);
  console.log("SENSITIVE: true — keep private; never commit or paste this artifact.");
} catch (error) {
  console.error("BACKUP FAILED:", redactError(error));
  process.exitCode = 1;
} finally {
  if (client) {
    await client.end().catch(() => {});
  }
}
