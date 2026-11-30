#!/usr/bin/env node
/**
 * Read-only comparison: existing UAT public schema vs a fresh canary built
 * from the full Drizzle migration chain. The canary is created and dropped
 * inside the UAT project; the existing UAT database is only read.
 */
import pg from "pg";
import crypto from "node:crypto";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { safeConnectionString, buildSslConfig, redactError, targetIdentity } from "./lib/db-safety.mjs";

const adminUrl = process.env.UAT_DATABASE_URL_UNPOOLED;
const mainUrl = process.env.DATABASE_URL;
if (!adminUrl || !mainUrl) {
  console.error("UAT_DATABASE_URL_UNPOOLED and DATABASE_URL are required.");
  process.exit(1);
}
const adminIdentity = targetIdentity(adminUrl);
const mainIdentity = targetIdentity(mainUrl);
if (!adminIdentity.hostIsNeon || adminIdentity.database !== mainIdentity.database || adminIdentity.user !== mainIdentity.user) {
  console.error("Refusing: admin URL is not the same UAT database/user.");
  process.exit(1);
}

const dbName = `dros_uat_compare_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
const admin = new pg.Client({ connectionString: safeConnectionString(adminUrl), ssl: buildSslConfig(adminUrl) });
const report = { existing: mainIdentity, canary: dbName, missingColumns: [], missingTables: [], extraTables: [], pass: false };

async function columns(client) {
  const res = await client.query(
    `SELECT table_name, column_name FROM information_schema.columns
     WHERE table_schema='public' ORDER BY table_name, ordinal_position`,
  );
  const map = new Map();
  for (const row of res.rows) {
    if (!map.has(row.table_name)) map.set(row.table_name, []);
    map.get(row.table_name).push(row.column_name);
  }
  return map;
}

let canaryUrl;
try {
  await admin.connect();
  await admin.query(`CREATE DATABASE "${dbName}"`);
  canaryUrl = new URL(adminUrl);
  canaryUrl.pathname = `/${dbName}`;
  canaryUrl = canaryUrl.toString();

  const pool = new pg.Pool({ connectionString: safeConnectionString(canaryUrl), ssl: buildSslConfig(canaryUrl), max: 1 });
  try {
    await migrate(drizzle(pool), { migrationsFolder: `${process.cwd()}/drizzle` });
  } finally {
    await pool.end().catch(() => {});
  }

  const canary = new pg.Client({ connectionString: safeConnectionString(canaryUrl), ssl: buildSslConfig(canaryUrl) });
  const existing = new pg.Client({ connectionString: safeConnectionString(mainUrl), ssl: buildSslConfig(mainUrl) });
  await Promise.all([canary.connect(), existing.connect()]);
  try {
    const canaryCols = await columns(canary);
    const existingCols = await columns(existing);
    for (const [table, cols] of canaryCols) {
      if (!existingCols.has(table)) {
        report.missingTables.push(table);
        continue;
      }
      const existingSet = new Set(existingCols.get(table));
      for (const col of cols) if (!existingSet.has(col)) report.missingColumns.push(`${table}.${col}`);
    }
    for (const table of existingCols.keys()) if (!canaryCols.has(table)) report.extraTables.push(table);
    report.pass = report.missingTables.length === 0 && report.missingColumns.length === 0;
  } finally {
    await canary.end().catch(() => {});
    await existing.end().catch(() => {});
  }

  await admin.query(`DROP DATABASE IF EXISTS "${dbName}" WITH (FORCE)`);
  report.canaryDropped = true;
} catch (error) {
  report.error = redactError(error);
  process.exitCode = 1;
  if (canaryUrl) {
    try { await admin.query(`DROP DATABASE IF EXISTS "${dbName}" WITH (FORCE)`); report.canaryDropped = true; } catch {}
  }
} finally {
  await admin.end().catch(() => {});
  console.log(JSON.stringify(report, null, 2));
}
