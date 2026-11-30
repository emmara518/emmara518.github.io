#!/usr/bin/env node
/**
 * Isolated UAT canary for migration 0006.
 *
 * Creates temporary databases INSIDE the approved Neon UAT project, runs the
 * project's Drizzle migrator against them, verifies the result, and drops them.
 * The existing `dros-math-uat-db` database is never modified.
 *
 * Why: the existing UAT database has no Drizzle journal (it was bootstrapped
 * from SCHEMA_SQL), so applying the runner there would attempt the
 * non-idempotent 0000 migration. This canary gives real-PostgreSQL evidence
 * without touching the existing database.
 *
 * Usage:
 *   node --env-file=<uat.env> scripts/uat-canary-migrate.mjs
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import pg from "pg";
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
  console.error("Refusing: the unpooled admin URL is not the same UAT database/user as DATABASE_URL.");
  process.exit(1);
}

const suffix = `${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
const fullDb = `dros_uat_full_${suffix}`;
const cleanDb = `dros_uat_clean_${suffix}`;
const admin = new pg.Client({
  connectionString: safeConnectionString(adminUrl),
  ssl: buildSslConfig(adminUrl),
  application_name: "dros-uat-canary-admin",
});

function urlFor(dbName) {
  const u = new URL(adminUrl);
  u.pathname = `/${dbName}`;
  return u.toString();
}

function migrationJournal(entries) {
  return { version: "7", dialect: "postgresql", entries };
}

function makePre0006Folder() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dros-uat-pre0006-"));
  fs.mkdirSync(path.join(dir, "meta"), { recursive: true });
  const journal = JSON.parse(fs.readFileSync(path.join(process.cwd(), "drizzle/meta/_journal.json"), "utf8"));
  const preEntries = journal.entries.filter((entry) => entry.idx <= 5);
  for (const entry of preEntries) {
    fs.copyFileSync(
      path.join(process.cwd(), "drizzle", `${entry.tag}.sql`),
      path.join(dir, `${entry.tag}.sql`),
    );
  }
  fs.writeFileSync(path.join(dir, "meta/_journal.json"), JSON.stringify(migrationJournal(preEntries), null, 2));
  return dir;
}

async function runMigrations(connectionString, migrationsFolder) {
  const pool = new pg.Pool({
    connectionString: safeConnectionString(connectionString),
    ssl: buildSslConfig(connectionString),
    max: 1,
    application_name: "dros-uat-canary-migrate",
  });
  try {
    const db = drizzle(pool);
    await migrate(db, { migrationsFolder });
  } finally {
    await pool.end().catch(() => {});
  }
}

async function verify(connectionString, { expectCleanup, expectPreRows, expectedByEmail = null }) {
  const client = new pg.Client({
    connectionString: safeConnectionString(connectionString),
    ssl: buildSslConfig(connectionString),
    application_name: "dros-uat-canary-verify",
  });
  await client.connect();
  try {
    const server = await client.query(`SELECT version() AS version, current_database() AS database, current_user AS username`);
    const journal = await client.query(`SELECT id, created_at FROM drizzle.__drizzle_migrations ORDER BY id`);
    const tables = await client.query(
      `SELECT tablename FROM pg_tables WHERE schemaname='public'
       AND tablename IN ('assistant_permissions','community_post_likes','student_invitations')
       ORDER BY tablename`,
    );
    const indexes = await client.query(
      `SELECT indexname FROM pg_indexes WHERE schemaname='public'
       AND indexname IN ('community_post_likes_unique','student_invitations_pending_email_unique')
       ORDER BY indexname`,
    );
    const fks = await client.query(
      `SELECT conname, pg_get_constraintdef(oid) AS definition FROM pg_constraint
       WHERE conrelid='student_invitations'::regclass AND contype='f'
       AND pg_get_constraintdef(oid) LIKE '%created_by%'`,
    );
    const enumValue = await client.query(
      `SELECT count(*)::int AS n FROM pg_enum e JOIN pg_type t ON t.oid=e.enumtypid
       WHERE t.typname='user_role' AND e.enumlabel='assistant'`,
    );

    let cleanup = null;
    if (expectCleanup) {
      const rows = await client.query(
        `SELECT email, token_hash, expires_at, created_at, consumed_at, revoked_at
         FROM student_invitations WHERE email LIKE 'canary-%@test.local' ORDER BY email, created_at`,
      );
      const byEmail = new Map();
      for (const row of rows.rows) {
        if (!byEmail.has(row.email)) byEmail.set(row.email, []);
        byEmail.get(row.email).push(row);
      }
      cleanup = [...byEmail.entries()].map(([email, group]) => {
        const live = group.filter((r) => r.consumed_at === null && r.revoked_at === null);
        const expectedLiveToken = expectedByEmail?.[email] ?? null;
        return {
          email,
          liveCount: live.length,
          liveToken: live[0]?.token_hash ?? null,
          expectedLiveToken,
          pass: live.length === 1 && live[0]?.token_hash === expectedLiveToken,
        };
      });
    }

    return {
      server: server.rows[0],
      journal: { count: journal.rows.length, entries: journal.rows },
      tables: tables.rows.map((r) => r.tablename),
      indexes: indexes.rows.map((r) => r.indexname),
      createdByForeignKeys: fks.rows,
      assistantEnumCount: enumValue.rows[0].n,
      cleanup,
      preRows: expectPreRows ?? null,
    };
  } finally {
    await client.end().catch(() => {});
  }
}

async function dropDatabase(name) {
  try {
    await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    return { name, dropped: true };
  } catch (error) {
    return { name, dropped: false, error: redactError(error) };
  }
}

const report = {
  capturedAt: new Date().toISOString(),
  adminTarget: adminIdentity,
  mainTarget: mainIdentity,
  providerNativeSnapshot: "NOT AVAILABLE — neonctl unauthenticated; no NEON_API_KEY",
  existingUatModified: false,
  canaries: {},
};

let preDir;
try {
  await admin.connect();

  // Canary 1: full 0000-0006 chain on a clean database.
  await admin.query(`CREATE DATABASE "${fullDb}"`);
  const fullUrl = urlFor(fullDb);
  await runMigrations(fullUrl, path.join(process.cwd(), "drizzle"));
  const fullVerify = await verify(fullUrl, { expectCleanup: false });

  // Real-PostgreSQL uniqueness check after 0006.
  const uniqueClient = new pg.Client({
    connectionString: safeConnectionString(fullUrl),
    ssl: buildSslConfig(fullUrl),
    application_name: "dros-uat-canary-unique",
  });
  await uniqueClient.connect();
  let uniqueResult;
  try {
    const insert = (token) =>
      uniqueClient.query(
        `INSERT INTO "student_invitations" ("email","name","token_hash","expires_at")
         VALUES ('canary-unique@test.local','Canary',$1,'2030-01-01T00:00:00Z')`,
        [token],
      );
    const results = await Promise.allSettled([insert("ca-a"), insert("ca-b")]);
    uniqueResult = {
      fulfilled: results.filter((r) => r.status === "fulfilled").length,
      rejected: results.filter((r) => r.status === "rejected").length,
      rejectedCode:
        results.find((r) => r.status === "rejected")?.reason?.code ??
        results.find((r) => r.status === "rejected")?.reason?.cause?.code ??
        null,
    };
  } finally {
    await uniqueClient.end().catch(() => {});
  }
  report.canaries.fullChain = { database: fullDb, verify: fullVerify, uniqueResult, dropped: await dropDatabase(fullDb) };

  // Canary 2: pre-0006 schema + synthetic duplicate data + 0006 cleanup.
  preDir = makePre0006Folder();
  await admin.query(`CREATE DATABASE "${cleanDb}"`);
  const cleanUrl = urlFor(cleanDb);
  await runMigrations(cleanUrl, preDir);

  const seedClient = new pg.Client({
    connectionString: safeConnectionString(cleanUrl),
    ssl: buildSslConfig(cleanUrl),
    application_name: "dros-uat-canary-seed",
  });
  await seedClient.connect();
  try {
    const insert = (email, token, createdAt, expiresAt, consumedAt = null, revokedAt = null) =>
      seedClient.query(
        `INSERT INTO "student_invitations"
         ("email","name","token_hash","expires_at","created_at","consumed_at","revoked_at")
         VALUES ($1,'Canary',$2,$3,$4,$5,$6)`,
        [email, token, expiresAt, createdAt, consumedAt, revokedAt],
      );
    await insert("canary-multi@test.local", "cm-old", "2026-01-01T00:00:00Z", "2030-01-01T00:00:00Z");
    await insert("canary-multi@test.local", "cm-new", "2026-02-01T00:00:00Z", "2030-01-01T00:00:00Z");
    await insert("canary-multi@test.local", "cm-exp", "2026-03-01T00:00:00Z", "2025-01-01T00:00:00Z");
    await insert("canary-valid-expired@test.local", "cve-valid", "2026-01-01T00:00:00Z", "2030-01-01T00:00:00Z");
    await insert("canary-valid-expired@test.local", "cve-exp", "2026-02-01T00:00:00Z", "2025-01-01T00:00:00Z");
    await insert("canary-all-expired@test.local", "cae-old", "2026-01-01T00:00:00Z", "2025-01-01T00:00:00Z");
    await insert("canary-all-expired@test.local", "cae-new", "2026-02-01T00:00:00Z", "2025-02-01T00:00:00Z");
    await insert("canary-state@test.local", "cs-consumed", "2026-01-01T00:00:00Z", "2030-01-01T00:00:00Z", "2026-01-02T00:00:00Z");
    await insert("canary-state@test.local", "cs-revoked", "2026-01-03T00:00:00Z", "2030-01-01T00:00:00Z", null, "2026-01-04T00:00:00Z");
    await insert("canary-state@test.local", "cs-live", "2026-01-05T00:00:00Z", "2030-01-01T00:00:00Z");
  } finally {
    await seedClient.end().catch(() => {});
  }

  await runMigrations(cleanUrl, path.join(process.cwd(), "drizzle"));
  const cleanVerify = await verify(cleanUrl, {
    expectCleanup: true,
    expectPreRows: 10,
    expectedByEmail: {
      "canary-multi@test.local": "cm-new",
      "canary-valid-expired@test.local": "cve-valid",
      "canary-all-expired@test.local": "cae-new",
      "canary-state@test.local": "cs-live",
    },
  });
  report.canaries.cleanup = { database: cleanDb, preRows: 10, verify: cleanVerify, dropped: await dropDatabase(cleanDb) };
} catch (error) {
  report.error = redactError(error);
  process.exitCode = 1;
} finally {
  if (preDir) fs.rmSync(preDir, { recursive: true, force: true });
  await admin.end().catch(() => {});
}

console.log(JSON.stringify(report, null, 2));
