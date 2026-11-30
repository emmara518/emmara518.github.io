#!/usr/bin/env node
/**
 * Read-only financial reconciliation against the approved UAT database.
 * No writes, no PII, one REPEATABLE READ READ ONLY transaction.
 *
 * Usage: node --env-file=<uat.env> scripts/uat-financial-reconciliation.mjs
 */
import pg from "pg";
import { safeConnectionString, buildSslConfig, redactError, targetIdentity, withConsistentReadOnlySnapshot } from "./lib/db-safety.mjs";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set — refusing to run.");
  process.exit(1);
}

const client = new pg.Client({
  connectionString: safeConnectionString(url),
  ssl: buildSslConfig(url),
  application_name: "dros-uat-reconciliation",
});

const queries = {
  wallet_balance_vs_ledger: `
    SELECT w.user_id, w.balance_cents,
           COALESCE(SUM(t.amount_cents), 0)::int AS ledger_sum,
           w.balance_cents - COALESCE(SUM(t.amount_cents), 0)::int AS drift
    FROM wallet_accounts w
    LEFT JOIN wallet_transactions t ON t.wallet_id = w.id
    GROUP BY w.user_id, w.balance_cents
    HAVING w.balance_cents <> COALESCE(SUM(t.amount_cents), 0)
    ORDER BY w.user_id
  `,
  paid_orders_without_succeeded_payment: `
    SELECT o.id, o.total_cents
    FROM orders o
    LEFT JOIN payments p ON p.order_id = o.id AND p.status = 'succeeded'
    WHERE o.status = 'paid' AND p.id IS NULL
    ORDER BY o.id
  `,
  paid_orders_without_exactly_one_invoice: `
    SELECT o.id, COUNT(i.id)::int AS invoices
    FROM orders o
    LEFT JOIN invoices i ON i.order_id = o.id
    WHERE o.status = 'paid'
    GROUP BY o.id
    HAVING COUNT(i.id) <> 1
    ORDER BY o.id
  `,
  duplicate_active_subscriptions: `
    SELECT user_id, course_id, COUNT(*)::int AS rows
    FROM subscriptions
    WHERE status = 'active'
    GROUP BY user_id, course_id
    HAVING COUNT(*) > 1
    ORDER BY user_id, course_id
  `,
  coupon_overuse: `
    SELECT id, code, used_count, max_uses
    FROM coupons
    WHERE used_count > max_uses
    ORDER BY id
  `,
  reviewed_but_pending_payment_requests: `
    SELECT id, status, reviewed_at, reviewed_by
    FROM payment_requests
    WHERE reviewed_at IS NOT NULL AND status = 'pending'
    ORDER BY id
  `,
};

try {
  await client.connect();
  const result = await withConsistentReadOnlySnapshot(client, async () => {
    const out = {};
    for (const [name, sql] of Object.entries(queries)) {
      const res = await client.query(sql);
      out[name] = { rows: res.rows, count: res.rows.length, pass: res.rows.length === 0 };
    }
    return out;
  });
  console.log(
    JSON.stringify(
      {
        capturedAt: new Date().toISOString(),
        target: targetIdentity(url),
        transaction: "REPEATABLE READ READ ONLY",
        checks: result,
        pass: Object.values(result).every((r) => r.pass),
      },
      null,
      2,
    ),
  );
} catch (error) {
  console.error("RECONCILIATION FAILED:", redactError(error));
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
