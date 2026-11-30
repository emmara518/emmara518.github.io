#!/usr/bin/env node
/**
 * Drop only disposable Stage 1B/1A canary databases in the approved UAT
 * project. Never touches `neondb` or any Production database.
 *
 * Usage: node --env-file=<uat.env> scripts/disposable-cleanup.mjs
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import pg from "pg";
import { buildSslConfig, safeConnectionString, targetIdentity } from "./lib/db-safety.mjs";

const adminUrl = process.env.UAT_DATABASE_URL_UNPOOLED;
if (!adminUrl) {
  console.error("UAT_DATABASE_URL_UNPOOLED is required.");
  process.exit(1);
}

const admin = new pg.Client({
  connectionString: safeConnectionString(adminUrl),
  ssl: buildSslConfig(adminUrl),
  application_name: "dros-disposable-cleanup",
});
const report = { target: targetIdentity(adminUrl), candidates: [], dropped: [], kept: ["neondb"], pass: false };

try {
  await admin.connect();
  const dbs = await admin.query(
    `SELECT datname FROM pg_database
     WHERE datname LIKE 'dros_uat_stage1b_%'
        OR datname LIKE 'dros_uat_full_%'
        OR datname LIKE 'dros_uat_clean_%'
        OR datname LIKE 'dros_uat_compare_%'
     ORDER BY datname`,
  );
  report.candidates = dbs.rows.map((r) => r.datname);
  for (const name of report.candidates) {
    try {
      await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
      report.dropped.push({ name, dropped: true });
    } catch (error) {
      report.dropped.push({ name, dropped: false, error: String(error.message).slice(0, 160) });
    }
  }
  const left = await admin.query(
    `SELECT count(*)::int AS n FROM pg_database WHERE datname LIKE 'dros_uat_%'`,
  );
  report.remainingDisposable = left.rows[0].n;
  report.pass = report.dropped.every((d) => d.dropped) && report.remainingDisposable === 0;
} catch (error) {
  report.error = String(error.message).replace(/postgres(?:ql)?:\/\/\S+/gi, "[redacted]");
  process.exitCode = 1;
} finally {
  const marker = path.join(os.tmpdir(), "opencode", "disposable-db-name.txt");
  if (fs.existsSync(marker)) fs.unlinkSync(marker);
  await admin.end().catch(() => {});
  console.log(JSON.stringify(report, null, 2));
}
