#!/usr/bin/env node
/**
 * Validate the disposable PostgreSQL target after the 38/38 smoke.
 * Financial checks return counts only; no raw user identifiers are emitted.
 *
 * Usage: DATABASE_URL=<disposable> node scripts/disposable-validate.mjs
 */
import pg from "pg";
import { buildSslConfig, redactError, safeConnectionString, targetIdentity } from "./lib/db-safety.mjs";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set — refusing to run.");
  process.exit(1);
}

const client = new pg.Client({
  connectionString: safeConnectionString(url),
  ssl: buildSslConfig(url),
  application_name: "dros-disposable-validate",
});

const checks = {
  wallet_balance_vs_ledger: `
    SELECT count(*)::int AS n FROM (
      SELECT w.user_id FROM wallet_accounts w
      LEFT JOIN wallet_transactions t ON t.wallet_id = w.id
      GROUP BY w.user_id, w.balance_cents
      HAVING w.balance_cents <> COALESCE(SUM(t.amount_cents), 0)
    ) drift`,
  paid_orders_without_succeeded_payment: `
    SELECT count(*)::int AS n FROM orders o
    LEFT JOIN payments p ON p.order_id = o.id AND p.status = 'succeeded'
    WHERE o.status = 'paid' AND p.id IS NULL`,
  paid_orders_without_exactly_one_invoice: `
    SELECT count(*)::int AS n FROM (
      SELECT o.id FROM orders o LEFT JOIN invoices i ON i.order_id = o.id
      WHERE o.status = 'paid' GROUP BY o.id HAVING COUNT(i.id) <> 1
    ) bad`,
  duplicate_active_subscriptions: `
    SELECT count(*)::int AS n FROM (
      SELECT user_id, course_id FROM subscriptions WHERE status = 'active'
      GROUP BY user_id, course_id HAVING COUNT(*) > 1
    ) bad`,
  coupon_overuse: `SELECT count(*)::int AS n FROM coupons WHERE used_count > max_uses`,
  reviewed_but_pending_payment_requests: `
    SELECT count(*)::int AS n FROM payment_requests WHERE reviewed_at IS NOT NULL AND status = 'pending'`,
  duplicate_live_invitation_groups: `
    SELECT count(*)::int AS n FROM (
      SELECT email FROM student_invitations WHERE consumed_at IS NULL AND revoked_at IS NULL
      GROUP BY email HAVING COUNT(*) > 1
    ) bad`,
};

const report = { target: targetIdentity(url), server: null, journal: null, schema: null, checks: {}, invitationConcurrency: null, pass: false };

try {
  await client.connect();
  const server = await client.query(`SELECT version() AS version, current_database() AS database, current_user AS username`);
  report.server = server.rows[0];
  const journal = await client.query(`SELECT count(*)::int AS n, max(created_at)::bigint AS last_at FROM drizzle.__drizzle_migrations`);
  report.journal = journal.rows[0];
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
  report.schema = {
    tables: tables.rows.map((r) => r.tablename),
    indexes: indexes.rows.map((r) => r.indexname),
    createdByForeignKeys: fks.rows,
    assistantEnumCount: enumValue.rows[0].n,
  };

  for (const [name, sql] of Object.entries(checks)) {
    const res = await client.query(sql);
    report.checks[name] = { count: res.rows[0].n, pass: res.rows[0].n === 0 };
  }

  // Explicit uniqueness check after the smoke (disposable synthetic data only).
  const email = `disposable-unique-${Date.now()}@test.local`;
  const insert = (token) =>
    client.query(
      `INSERT INTO student_invitations (email,name,token_hash,expires_at)
       VALUES ($1,'Disposable',$2,'2030-01-01T00:00:00Z')`,
      [email, token],
    );
  const results = await Promise.allSettled([insert(`${email}-a`), insert(`${email}-b`)]);
  report.invitationConcurrency = {
    fulfilled: results.filter((r) => r.status === "fulfilled").length,
    rejected: results.filter((r) => r.status === "rejected").length,
    rejectedCode:
      results.find((r) => r.status === "rejected")?.reason?.code ??
      results.find((r) => r.status === "rejected")?.reason?.cause?.code ??
      null,
  };
  await client.query(`DELETE FROM student_invitations WHERE email = $1`, [email]);

  report.pass =
    report.journal.n === 7 &&
    Number(report.journal.last_at) === 1795000000000 &&
    report.schema.tables.includes("assistant_permissions") &&
    report.schema.tables.includes("community_post_likes") &&
    report.schema.indexes.includes("community_post_likes_unique") &&
    report.schema.indexes.includes("student_invitations_pending_email_unique") &&
    report.schema.createdByForeignKeys.length === 1 &&
    report.schema.assistantEnumCount === 1 &&
    Object.values(report.checks).every((c) => c.pass) &&
    report.invitationConcurrency.fulfilled === 1 &&
    report.invitationConcurrency.rejected === 1 &&
    report.invitationConcurrency.rejectedCode === "23505";
} catch (error) {
  report.error = redactError(error);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
  console.log(JSON.stringify(report, null, 2));
}
