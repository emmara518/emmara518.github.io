#!/usr/bin/env node
/**
 * Read-only C-21 root-cause investigation.
 * Output is sanitized: raw user UUIDs and emails are replaced by opaque labels.
 *
 * Usage: node --env-file=<uat.env> scripts/uat-c21-root-cause.mjs
 */
import fs from "node:fs";
import pg from "pg";
import { safeConnectionString, buildSslConfig, targetIdentity } from "./lib/db-safety.mjs";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set — refusing to run.");
  process.exit(1);
}

function idsFromEvidence() {
  const text = fs.readFileSync("FINAL_AUDIT_CLOSURE/EVIDENCE/uat-financial-reconciliation.txt", "utf8");
  return [...text.matchAll(/"user_id"\s*:\s*"([0-9a-f-]{36})"/g)].map((m) => m[1]);
}

const ids = idsFromEvidence();
if (ids.length === 0) {
  console.error("No C-21 account ids found in the retained evidence.");
  process.exit(1);
}

const labels = new Map(ids.map((id, i) => [id, `UAT-ACCOUNT-${String(i + 1).padStart(2, "0")}`]));
const client = new pg.Client({
  connectionString: safeConnectionString(url),
  ssl: buildSslConfig(url),
  application_name: "dros-uat-c21-root-cause",
});

function classifyEmail(email) {
  if (!email) return "missing";
  const [local, domain] = email.split("@");
  if (domain === "dros-math.com") return "seed-domain";
  if (domain === "test.local" || domain === "example.test" || domain?.endsWith(".test")) return "synthetic-test-domain";
  if (domain === "parents.dros-math.com") return "parent-synthetic-domain";
  return `other-domain:${domain}`;
}

function localPattern(email) {
  if (!email) return "missing";
  const local = email.split("@")[0];
  if (/^sprint/i.test(local)) return "sprint-prefix";
  if (/^cto/i.test(local)) return "cto-prefix";
  if (/^uat/i.test(local)) return "uat-prefix";
  if (/^test/i.test(local)) return "test-prefix";
  if (/^[a-z]+[._-]?\d/i.test(local)) return "generated-prefix";
  return "other-local-pattern";
}

try {
  await client.connect();
  await client.query("BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
  const accounts = [];
  for (const id of ids) {
    const label = labels.get(id);
    const user = await client.query(
      `SELECT id, created_at, role, email, phone IS NOT NULL AS has_phone, guardian_phone IS NOT NULL AS has_guardian_phone, is_active
       FROM users WHERE id = $1`,
      [id],
    );
    const wallet = await client.query(
      `SELECT id, balance_cents FROM wallet_accounts WHERE user_id = $1`,
      [id],
    );
    const tx = await client.query(
      `SELECT kind, amount_cents, created_at FROM wallet_transactions
       WHERE wallet_id = ANY($1::uuid[]) ORDER BY created_at`,
      [wallet.rows.map((w) => w.id)],
    );
    const audit = await client.query(
      `SELECT action, entity, created_at FROM audit_logs
       WHERE entity_id = $1::text OR actor_id = $1::uuid ORDER BY created_at`,
      [id],
    );
    const orders = await client.query(
      `SELECT o.status, o.total_cents, o.created_at, c.slug AS course_slug
       FROM orders o JOIN courses c ON c.id = o.course_id WHERE o.user_id = $1 ORDER BY o.created_at`,
      [id],
    );
    const subscriptions = await client.query(
      `SELECT s.status, s.starts_at, c.slug AS course_slug FROM subscriptions s
       JOIN courses c ON c.id = s.course_id WHERE s.user_id = $1 ORDER BY s.starts_at`,
      [id],
    );
    const payments = await client.query(
      `SELECT p.provider, p.status, p.amount_cents, p.created_at FROM payments p
       JOIN orders o ON o.id = p.order_id WHERE o.user_id = $1 ORDER BY p.created_at`,
      [id],
    );
    const invoices = await client.query(
      `SELECT i.number, i.total_cents, i.issued_at FROM invoices i
       JOIN orders o ON o.id = i.order_id WHERE o.user_id = $1 ORDER BY i.issued_at`,
      [id],
    );
    const sessions = await client.query(`SELECT count(*)::int AS n FROM sessions WHERE user_id = $1`, [id]);
    const ledgerSum = tx.rows.reduce((sum, row) => sum + row.amount_cents, 0);
    accounts.push({
      label,
      user: user.rows[0]
        ? {
            createdAt: user.rows[0].created_at,
            role: user.rows[0].role,
            emailClass: classifyEmail(user.rows[0].email),
            emailLocalPattern: localPattern(user.rows[0].email),
            hasPhone: user.rows[0].has_phone,
            hasGuardianPhone: user.rows[0].has_guardian_phone,
            isActive: user.rows[0].is_active,
          }
        : null,
      wallet: wallet.rows[0]
        ? { balanceCents: wallet.rows[0].balance_cents, ledgerSum, driftCents: wallet.rows[0].balance_cents - ledgerSum }
        : null,
      transactions: tx.rows.map((r) => ({ kind: r.kind, amountCents: r.amount_cents, createdAt: r.created_at })),
      audit: audit.rows.map((r) => ({ action: r.action, entity: r.entity, createdAt: r.created_at })),
      orders: orders.rows,
      subscriptions: subscriptions.rows,
      payments: payments.rows,
      invoices: invoices.rows,
      sessions: sessions.rows[0].n,
    });
  }
  await client.query("ROLLBACK");
  console.log(
    JSON.stringify(
      {
        capturedAt: new Date().toISOString(),
        target: targetIdentity(url),
        transaction: "REPEATABLE READ READ ONLY",
        accounts,
        provenanceNote:
          "Labels are opaque; raw UUIDs and emails are intentionally omitted. Seed-domain accounts are application demo accounts; synthetic-test-domain accounts are test fixtures. Classification alone does not prove safe deletion.",
      },
      null,
      2,
    ),
  );
} catch (error) {
  console.error("C-21 INVESTIGATION FAILED:", String(error.message).replace(/postgres(?:ql)?:\/\/\S+/gi, "[redacted]"));
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
