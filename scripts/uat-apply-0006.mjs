#!/usr/bin/env node
/**
 * Apply migration 0006 to the approved Neon UAT database using the Drizzle
 * migration runner.
 *
 * The existing UAT database was bootstrapped from SCHEMA_SQL and has no
 * Drizzle journal. After an independent schema comparison confirmed that every
 * migration column exists and only the two 0006 tables are missing, this
 * script reconciles the journal for 0000-0005 (exact file hashes + journal
 * timestamps) and then lets `migrate()` apply 0006. It never skips 0006.
 *
 * Safety:
 *  - refuses unless the target matches the explicit UAT_* identity;
 *  - requires --confirm and UAT_APPLY_CONFIRM=YES;
 *  - never prints the connection string;
 *  - refuses to baseline if any 0006 object already exists;
 *  - does not touch Production.
 *
 * Usage:
 *   UAT_APPLY_CONFIRM=YES node --env-file=<uat.env> scripts/uat-apply-0006.mjs --confirm
 */
import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { safeConnectionString, buildSslConfig, redactError, targetIdentity } from "./lib/db-safety.mjs";

const adminUrl = process.env.UAT_DATABASE_URL_UNPOOLED;
const mainUrl = process.env.DATABASE_URL;
if (!adminUrl || !mainUrl) {
  console.error("UAT_DATABASE_URL_UNPOOLED and DATABASE_URL are required.");
  process.exit(1);
}
if (!process.argv.includes("--confirm") || process.env.UAT_APPLY_CONFIRM !== "YES") {
  console.error("Migration is manual-only. Re-run with --confirm and UAT_APPLY_CONFIRM=YES.");
  process.exit(1);
}

const identity = targetIdentity(adminUrl);
const mainIdentity = targetIdentity(mainUrl);
if (
  !identity.hostIsNeon ||
  identity.database !== mainIdentity.database ||
  identity.user !== mainIdentity.user ||
  (process.env.UAT_PGHOST_UNPOOLED && identity.hostFingerprint !== targetIdentity(`postgresql://x@${process.env.UAT_PGHOST_UNPOOLED}`).hostFingerprint)
) {
  console.error("Refusing: target does not match the explicit UAT identity.");
  process.exit(1);
}

const migrationsFolder = `${process.cwd()}/drizzle`;
const migrations = readMigrationFiles({ migrationsFolder });
const baseline = migrations.filter((m) => m.folderMillis <= 1793632639639);
if (baseline.length !== 6) {
  console.error(`Refusing: expected 6 baseline migrations, found ${baseline.length}.`);
  process.exit(1);
}

const client = new pg.Client({
  connectionString: safeConnectionString(adminUrl),
  ssl: buildSslConfig(adminUrl),
  application_name: "dros-uat-apply-0006",
});
const report = { target: identity, baselineInserted: 0, migrated: false, journal: null, schema: null, pass: false };

try {
  await client.connect();

  const objects = await client.query(
    `SELECT
       to_regclass('public.assistant_permissions') AS assistant_permissions,
       to_regclass('public.community_post_likes') AS community_post_likes,
       to_regclass('public.student_invitations') AS student_invitations`,
  );
  const existing = objects.rows[0];
  if (existing.assistant_permissions || existing.community_post_likes) {
    throw new Error("Refusing: a 0006 object already exists; database is not pre-0006.");
  }
  if (!existing.student_invitations) {
    throw new Error("Refusing: student_invitations is missing; not the expected UAT schema.");
  }

  await client.query(`CREATE SCHEMA IF NOT EXISTS "drizzle"`);
  await client.query(
    `CREATE TABLE IF NOT EXISTS "drizzle"."__drizzle_migrations" (
       id SERIAL PRIMARY KEY,
       hash text NOT NULL,
       created_at bigint
     )`,
  );
  const existingJournal = await client.query(
    `SELECT count(*)::int AS n, COALESCE(max(created_at), 0)::bigint AS last_created_at
     FROM "drizzle"."__drizzle_migrations"`,
  );
  const journalCount = existingJournal.rows[0].n;
  const lastCreatedAt = Number(existingJournal.rows[0].last_created_at);
  if (journalCount > 0 && lastCreatedAt !== 1793632639639 && lastCreatedAt !== 1795000000000) {
    throw new Error(
      `Refusing: journal has ${journalCount} row(s) with last created_at=${lastCreatedAt}; not a clean 0005 baseline or applied 0006.`,
    );
  }
  if (journalCount === 0) {
    await client.query("BEGIN");
    try {
      for (const migration of baseline) {
        await client.query(
          `INSERT INTO "drizzle"."__drizzle_migrations" ("hash","created_at") VALUES ($1,$2)`,
          [migration.hash, migration.folderMillis],
        );
        report.baselineInserted++;
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    }
  } else {
    report.baselineInserted = 0;
  }
} finally {
  await client.end().catch(() => {});
}

const pool = new pg.Pool({
  connectionString: safeConnectionString(adminUrl),
  ssl: buildSslConfig(adminUrl),
  max: 1,
  application_name: "dros-uat-migrate-0006",
});
try {
  await migrate(drizzle(pool), { migrationsFolder });
  report.migrated = true;
} catch (error) {
  report.error = redactError(error);
  process.exitCode = 1;
} finally {
  await pool.end().catch(() => {});
}

const verify = new pg.Client({
  connectionString: safeConnectionString(adminUrl),
  ssl: buildSslConfig(adminUrl),
  application_name: "dros-uat-verify-0006",
});
try {
  await verify.connect();
  const journal = await verify.query(`SELECT id, created_at FROM "drizzle"."__drizzle_migrations" ORDER BY id`);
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
  report.journal = { count: journal.rows.length, entries: journal.rows };
  report.schema = {
    tables: tables.rows.map((r) => r.tablename),
    indexes: indexes.rows.map((r) => r.indexname),
    createdByForeignKeys: fks.rows,
    assistantEnumCount: enumValue.rows[0].n,
  };
  report.pass =
    report.migrated &&
    report.journal.count === 7 &&
    report.schema.tables.includes("assistant_permissions") &&
    report.schema.tables.includes("community_post_likes") &&
    report.schema.indexes.includes("community_post_likes_unique") &&
    report.schema.indexes.includes("student_invitations_pending_email_unique") &&
    report.schema.createdByForeignKeys.length === 1 &&
    report.schema.assistantEnumCount === 1;
} catch (error) {
  report.error = redactError(error);
  process.exitCode = 1;
} finally {
  await verify.end().catch(() => {});
  console.log(JSON.stringify(report, null, 2));
}
