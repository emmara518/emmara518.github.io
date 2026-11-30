#!/usr/bin/env node
/**
 * Create a disposable PostgreSQL database in the approved Neon UAT project,
 * apply migrations 0000-0006 with the Drizzle runner, seed synthetic demo
 * fixtures, and leave the database ready for the 38/38 smoke.
 *
 * The database name is written to a temp file for the caller; the connection
 * string is never printed or written to the repository.
 *
 * Usage:
 *   DEMO_SEED_PASSWORD=... MASTER_ADMIN_PASSWORD=... \
 *   node --env-file=<uat.env> scripts/uat-disposable-create.mjs
 */
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { safeConnectionString, buildSslConfig, redactError, targetIdentity } from "./lib/db-safety.mjs";

const adminUrl = process.env.UAT_DATABASE_URL_UNPOOLED;
const mainUrl = process.env.DATABASE_URL;
const demoPassword = process.env.DEMO_SEED_PASSWORD;
const adminPassword = process.env.MASTER_ADMIN_PASSWORD;
if (!adminUrl || !mainUrl || !demoPassword || !adminPassword) {
  console.error("UAT_DATABASE_URL_UNPOOLED, DATABASE_URL and seed passwords are required.");
  process.exit(1);
}

const adminIdentity = targetIdentity(adminUrl);
const mainIdentity = targetIdentity(mainUrl);
if (!adminIdentity.hostIsNeon || adminIdentity.database !== mainIdentity.database || adminIdentity.user !== mainIdentity.user) {
  console.error("Refusing: admin URL is not the same UAT database/user.");
  process.exit(1);
}

const dbName = `dros_uat_stage1b_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
const admin = new pg.Client({ connectionString: safeConnectionString(adminUrl), ssl: buildSslConfig(adminUrl), application_name: "dros-stage1b-admin" });
const report = { database: dbName, target: adminIdentity, migrated: false, seeded: false, journal: null, schema: null, seedCounts: null };

function urlFor(name) {
  const u = new URL(adminUrl);
  u.pathname = `/${name}`;
  return u.toString();
}

let dbUrl;
try {
  await admin.connect();
  await admin.query(`CREATE DATABASE "${dbName}"`);
  dbUrl = urlFor(dbName);

  const pool = new pg.Pool({ connectionString: safeConnectionString(dbUrl), ssl: buildSslConfig(dbUrl), max: 1, application_name: "dros-stage1b-migrate" });
  try {
    await migrate(drizzle(pool), { migrationsFolder: `${process.cwd()}/drizzle` });
    report.migrated = true;
    // The migration chain intentionally predates some additive app-schema
    // columns that live in SCHEMA_SQL. Apply the same idempotent bootstrap the
    // app uses in non-production so the disposable target matches the runtime.
    const { SCHEMA_SQL } = await import("../src/db/init-sql.ts");
    await pool.query(SCHEMA_SQL);
    report.schemaSqlApplied = true;
  } finally {
    await pool.end().catch(() => {});
  }

  process.env.NODE_ENV = "test";
  process.env.DATABASE_URL = dbUrl;
  const { seedDatabase } = await import("../src/db/seed.ts");
  const seedPool = new pg.Pool({ connectionString: safeConnectionString(dbUrl), ssl: buildSslConfig(dbUrl), max: 1, application_name: "dros-stage1b-seed" });
  try {
    await seedDatabase(drizzle(seedPool));
    report.seeded = true;
  } finally {
    await seedPool.end().catch(() => {});
  }

  const verify = new pg.Client({ connectionString: safeConnectionString(dbUrl), ssl: buildSslConfig(dbUrl), application_name: "dros-stage1b-verify" });
  await verify.connect();
  try {
    const server = await verify.query(`SELECT version() AS version, current_database() AS database, current_user AS username`);
    report.server = server.rows[0];
    const journal = await verify.query(`SELECT id, created_at FROM drizzle.__drizzle_migrations ORDER BY id`);
    const tables = await verify.query(
      `SELECT tablename FROM pg_tables WHERE schemaname='public'
       AND tablename IN ('assistant_permissions','community_post_likes','student_invitations')
       ORDER BY tablename`,
    );
    const indexes = await verify.query(
      `SELECT indexname FROM pg_indexes WHERE schemaname='public'
       AND indexname IN ('community_post_likes_unique','student_invitations_pending_email_unique')
       ORDER BY indexname`,
    );
    const fks = await verify.query(
      `SELECT conname, pg_get_constraintdef(oid) AS definition FROM pg_constraint
       WHERE conrelid='student_invitations'::regclass AND contype='f'
       AND pg_get_constraintdef(oid) LIKE '%created_by%'`,
    );
    const enumValue = await verify.query(
      `SELECT count(*)::int AS n FROM pg_enum e JOIN pg_type t ON t.oid=e.enumtypid
       WHERE t.typname='user_role' AND e.enumlabel='assistant'`,
    );
    const counts = await verify.query(
      `SELECT
        (SELECT count(*)::int FROM users) AS users,
        (SELECT count(*)::int FROM courses) AS courses,
        (SELECT count(*)::int FROM exams) AS exams,
        (SELECT count(*)::int FROM subscriptions) AS subscriptions,
        (SELECT count(*)::int FROM parent_links) AS parent_links,
        (SELECT count(*)::int FROM wallet_accounts) AS wallets,
        (SELECT count(*)::int FROM wallet_transactions) AS wallet_transactions`,
    );
    report.journal = { count: journal.rows.length, entries: journal.rows };
    report.schema = {
      tables: tables.rows.map((r) => r.tablename),
      indexes: indexes.rows.map((r) => r.indexname),
      createdByForeignKeys: fks.rows,
      assistantEnumCount: enumValue.rows[0].n,
    };
    report.seedCounts = counts.rows[0];
  } finally {
    await verify.end().catch(() => {});
  }

  fs.writeFileSync(path.join(os.tmpdir(), "opencode", "disposable-db-name.txt"), dbName, { mode: 0o600 });
  report.pass =
    report.migrated &&
    report.seeded &&
    report.journal.count === 7 &&
    report.schema.tables.includes("assistant_permissions") &&
    report.schema.tables.includes("community_post_likes") &&
    report.schema.indexes.includes("community_post_likes_unique") &&
    report.schema.indexes.includes("student_invitations_pending_email_unique") &&
    report.schema.createdByForeignKeys.length === 1 &&
    report.schema.assistantEnumCount === 1 &&
    report.seedCounts.users >= 4 &&
    report.seedCounts.courses >= 1 &&
    report.seedCounts.exams >= 1;
} catch (error) {
  report.error = redactError(error);
  process.exitCode = 1;
  if (dbUrl) {
    try { await admin.query(`DROP DATABASE IF EXISTS "${dbName}" WITH (FORCE)`); report.droppedOnError = true; } catch {}
  }
} finally {
  await admin.end().catch(() => {});
  console.log(JSON.stringify(report, null, 2));
}
