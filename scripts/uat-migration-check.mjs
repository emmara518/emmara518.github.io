#!/usr/bin/env node
/**
 * Read-only UAT migration preflight/postflight.
 *
 * Usage:
 *   node --env-file=<uat.env> scripts/uat-migration-check.mjs pre
 *   node --env-file=<uat.env> scripts/uat-migration-check.mjs post
 *
 * Never prints DATABASE_URL, passwords, emails, names or tokens.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import pg from "pg";
import { safeConnectionString, buildSslConfig, redactError, targetIdentity } from "./lib/db-safety.mjs";

const mode = process.argv[2];
if (mode !== "pre" && mode !== "post") {
  console.error("Usage: node scripts/uat-migration-check.mjs <pre|post>");
  process.exit(1);
}

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set — refusing to run.");
  process.exit(1);
}

const identity = targetIdentity(url);
const evidenceDir = path.join(process.cwd(), "FINAL_AUDIT_CLOSURE", "EVIDENCE");
const snapshotPath = path.join(evidenceDir, "uat-invitation-pre-snapshot.json");

function hmac(email, salt) {
  return crypto.createHmac("sha256", salt).update(email.toLowerCase()).digest("hex").slice(0, 24);
}

const { Client } = pg;
const client = new Client({
  connectionString: safeConnectionString(url),
  ssl: buildSslConfig(url),
  application_name: `dros-uat-${mode}flight`,
});

try {
  await client.connect();

  const version = await client.query(
    `SELECT version() AS version, current_database() AS database, current_user AS username`,
  );
  const journalTable = await client.query(
    `SELECT to_regclass('drizzle.__drizzle_migrations') AS name`,
  );
  const journal = journalTable.rows[0]?.name
    ? await client.query(
        `SELECT id, created_at FROM drizzle.__drizzle_migrations ORDER BY id`,
      )
    : { rows: [] };

  const tables = await client.query(
    `SELECT tablename FROM pg_tables
     WHERE schemaname = 'public'
       AND tablename IN ('assistant_permissions','community_post_likes','student_invitations')
     ORDER BY tablename`,
  );
  const indexes = await client.query(
    `SELECT indexname FROM pg_indexes
     WHERE schemaname = 'public'
       AND indexname IN ('community_post_likes_unique','student_invitations_pending_email_unique')
     ORDER BY indexname`,
  );
  const fks = await client.query(
    `SELECT conname, pg_get_constraintdef(oid) AS definition
     FROM pg_constraint
     WHERE conrelid = 'student_invitations'::regclass
       AND contype = 'f'
       AND pg_get_constraintdef(oid) LIKE '%created_by%'`,
  );
  const counts = await client.query(
    `SELECT
       count(*) FILTER (WHERE consumed_at IS NULL AND revoked_at IS NULL AND expires_at > now())::int AS live_valid,
       count(*) FILTER (WHERE consumed_at IS NULL AND revoked_at IS NULL AND expires_at <= now())::int AS live_expired,
       count(*) FILTER (WHERE consumed_at IS NOT NULL)::int AS consumed,
       count(*) FILTER (WHERE revoked_at IS NOT NULL)::int AS revoked
     FROM student_invitations`,
  );
  const duplicateGroups = await client.query(
    `SELECT count(*)::int AS n FROM (
       SELECT email FROM student_invitations
       WHERE consumed_at IS NULL AND revoked_at IS NULL
       GROUP BY email HAVING count(*) > 1
     ) duplicated`,
  );

  if (mode === "pre") {
    const live = await client.query(
      `SELECT id, email, expires_at, created_at
       FROM student_invitations
       WHERE consumed_at IS NULL AND revoked_at IS NULL AND expires_at > now()
       ORDER BY email, created_at DESC, id DESC`,
    );
    const salt = crypto.randomBytes(16).toString("hex");
    const snapshot = {
      capturedAt: new Date().toISOString(),
      target: identity,
      salt,
      rows: live.rows.map((row) => ({
        id: row.id,
        emailHash: hmac(row.email, salt),
        expiresAt: new Date(row.expires_at).toISOString(),
        createdAt: new Date(row.created_at).toISOString(),
      })),
    };
    fs.writeFileSync(snapshotPath, JSON.stringify(snapshot, null, 2), { mode: 0o600 });

    const report = {
      mode,
      capturedAt: new Date().toISOString(),
      target: identity,
      server: version.rows[0],
      journal: { table: journalTable.rows[0]?.name ?? null, count: journal.rows.length, entries: journal.rows },
      schema: {
        tables: tables.rows.map((r) => r.tablename),
        indexes: indexes.rows.map((r) => r.indexname),
        createdByForeignKeys: fks.rows,
      },
      invitationCounts: counts.rows[0],
      duplicateLiveGroups: duplicateGroups.rows[0].n,
      liveValidSnapshotRows: snapshot.rows.length,
      snapshotFile: "FINAL_AUDIT_CLOSURE/EVIDENCE/uat-invitation-pre-snapshot.json",
      providerNativeSnapshot:
        "NOT AVAILABLE — neonctl requires browser auth and no NEON_API_KEY is present in the approved environment",
    };
    console.log(JSON.stringify(report, null, 2));
  } else {
    if (!fs.existsSync(snapshotPath)) {
      throw new Error("Pre-migration invitation snapshot is missing; cannot verify preservation.");
    }
    const snapshot = JSON.parse(fs.readFileSync(snapshotPath, "utf8"));
    const byHash = new Map();
    for (const row of snapshot.rows) {
      if (!byHash.has(row.emailHash)) byHash.set(row.emailHash, []);
      byHash.get(row.emailHash).push(row);
    }

    const current = await client.query(
      `SELECT id, email, consumed_at, revoked_at, expires_at, created_at
       FROM student_invitations
       WHERE id = ANY($1::uuid[])`,
      [snapshot.rows.map((r) => r.id)],
    );
    const currentById = new Map(current.rows.map((row) => [row.id, row]));

    const failures = [];
    for (const [emailHash, rows] of byHash) {
      const sorted = [...rows].sort((a, b) => {
        const t = new Date(b.createdAt) - new Date(a.createdAt);
        return t !== 0 ? t : String(b.id).localeCompare(String(a.id));
      });
      const keep = sorted[0];
      for (const row of rows) {
        const now = currentById.get(row.id);
        if (!now) {
          failures.push({ emailHash, id: row.id, reason: "missing" });
          continue;
        }
        if (row.id === keep.id) {
          if (now.consumed_at !== null || now.revoked_at !== null) {
            failures.push({ emailHash, id: row.id, reason: "expected_kept_but_not_live" });
          }
        } else if (now.revoked_at === null && now.consumed_at === null) {
          failures.push({ emailHash, id: row.id, reason: "expected_revoked_but_live" });
        }
      }
    }

    const report = {
      mode,
      capturedAt: new Date().toISOString(),
      target: identity,
      server: version.rows[0],
      journal: { table: journalTable.rows[0]?.name ?? null, count: journal.rows.length, entries: journal.rows },
      schema: {
        tables: tables.rows.map((r) => r.tablename),
        indexes: indexes.rows.map((r) => r.indexname),
        createdByForeignKeys: fks.rows,
      },
      invitationCounts: counts.rows[0],
      duplicateLiveGroups: duplicateGroups.rows[0].n,
      invitationPreservation: {
        checkedEmails: byHash.size,
        checkedRows: snapshot.rows.length,
        failures,
        pass: failures.length === 0,
      },
      expected: {
        tables: ["assistant_permissions", "community_post_likes", "student_invitations"],
        indexes: ["community_post_likes_unique", "student_invitations_pending_email_unique"],
        createdByForeignKeyCount: 1,
        duplicateLiveGroups: 0,
      },
    };
    console.log(JSON.stringify(report, null, 2));
  }
} catch (error) {
  console.error("UAT CHECK FAILED:", redactError(error));
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
