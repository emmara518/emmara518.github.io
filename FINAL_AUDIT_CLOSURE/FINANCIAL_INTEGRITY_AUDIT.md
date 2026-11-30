# Financial Integrity Audit

**Candidate:** `audit/closure-26aebcc` @ `8d2f45d1ae943505aaed407ab64c124d3466d9a2`  
**Scope:** wallet ledger, purchases, coupons, manual enrollment, payment requests, invoices, subscriptions, admin adjustments.  
**Money unit:** integer EGP cents. **No Production writes or real payments were performed.**

## 1. Ledger model

| Table | Role |
|---|---|
| `wallet_accounts` | Current balance (one row per user) |
| `wallet_transactions` | Append-only ledger (`topup`, `purchase`, `refund`, `grant`) |
| `orders` | Purchase header (`pending/paid/failed/refunded`) |
| `payments` | Provider settlement (`wallet/manual/card`, `pending/succeeded/failed`) |
| `invoices` | One unique invoice per order |
| `subscriptions` | One unique row per user/course (`active/expired/cancelled`) |
| `coupons` / `coupon_redemptions` | Code inventory, use count, one use per user/code |
| `payment_requests` | Manual transfer proof + review state |

## 2. Wallet purchase transaction

`purchaseCourse(userId, courseId, couponCode)` performs one DB transaction:

1. Load published course.
2. Lock the course row (`SELECT ... FOR UPDATE`) — serializes purchase/redemption for that course.
3. Check the single subscription row; active → 409.
4. Validate `course_percent` coupon (kind, active, uses, expiry).
5. Reserve coupon with `UPDATE ... WHERE isActive AND usedCount < maxUses`; set `isActive` when exhausted.
6. Conditional debit: `UPDATE wallet_accounts SET balance = balance - total WHERE userId = ? AND balance >= total`; no row → `INSUFFICIENT_FUNDS` and rollback.
7. Insert order(paid), payment(wallet,succeeded), invoice(unique), subscription(active or reactivate cancelled/expired).
8. Notification + audit log.

Any failure rolls back all steps. The real-PostgreSQL UAT suite exercised competing purchases and concurrent enrollment; both PASS.

## 3. Coupon integrity

| Control | Implementation |
|---|---|
| Exhaustion race | Conditional increment in `reserveCoupon`; no overuse |
| Per-user reuse | Unique `(coupon_id, user_id)` redemption row |
| Expiry | Checked before reserve/redeem |
| Kind isolation | `course_percent` only in purchase; `wallet_balance`/`course_access` only in redeem |
| Course access | Requires published course; reactivates an existing non-active subscription row |
| Code entropy | 8 random bytes → 32-char alphabet, `DROS-XXXX-XXXX`; ~40 bits; modulo bias is small and acceptable for one-use codes |

## 4. Manual / center enrollment

`POST /admin/billing/manual-enroll` (Super Admin only) in one transaction:

- Student by email, published course.
- Course row lock; reject active subscription.
- Order(paid) + invoice(unique UUID) + **payment(manual,succeeded)** + subscription(active/reactivated).
- Audit log with amount, method, student, course.

C-09 closed the previous gap where an order/invoice/subscription existed without a payment row.

## 5. Admin wallet adjustment

`POST /admin/users/[id]/wallet` (Super Admin only):

- Creates the wallet if absent, locks the row.
- Performs a **conditional UPDATE**: `balance + amount >= 0`. If no row is updated → 422 `INSUFFICIENT_BALANCE`.
- Appends a `grant`/`purchase` ledger row, notification and audit log.
- C-08 fixed the stale-read check that allowed concurrent overdraw.

## 6. Payment requests

- Student upload: PNG/JPG/WEBP ≤5 MB, private `proofs/` key, `upload` rate limit.
- Admin issue: Super Admin only; pending-only conditional update; coupon `maxUses=1`; request `approved`; notification; all in one transaction.
- Admin reject: Super Admin only; pending-only conditional update + notification in one transaction (C-14).
- Screenshot delivery: Super Admin only; private/signed.
- Request amount bounds: 50–50,000 EGP; issued wallet amount must be > 0; redemption validates the coupon amount.

## 7. Invariants and reconciliation queries (read-only, owner-run)

These are intentionally SELECT-only. Run on a backup/read replica or during a maintenance read window; do not run as part of this audit.

```sql
-- 1. Wallet balance must equal the sum of its ledger rows.
SELECT w.user_id, w.balance_cents,
       COALESCE(SUM(t.amount_cents), 0)::int AS ledger_sum,
       w.balance_cents - COALESCE(SUM(t.amount_cents), 0)::int AS drift
FROM wallet_accounts w
LEFT JOIN wallet_transactions t ON t.wallet_id = w.id
GROUP BY w.user_id, w.balance_cents
HAVING w.balance_cents <> COALESCE(SUM(t.amount_cents), 0);

-- 2. Every paid order should have at least one succeeded payment.
SELECT o.id, o.total_cents
FROM orders o
LEFT JOIN payments p ON p.order_id = o.id AND p.status = 'succeeded'
WHERE o.status = 'paid' AND p.id IS NULL;

-- 3. Every paid order should have exactly one invoice.
SELECT o.id, COUNT(i.id) AS invoices
FROM orders o
LEFT JOIN invoices i ON i.order_id = o.id
WHERE o.status = 'paid'
GROUP BY o.id
HAVING COUNT(i.id) <> 1;

-- 4. No duplicate active subscriptions (the unique index should make this empty).
SELECT user_id, course_id, COUNT(*) AS rows
FROM subscriptions
WHERE status = 'active'
GROUP BY user_id, course_id
HAVING COUNT(*) > 1;

-- 5. Coupon overuse.
SELECT id, code, used_count, max_uses
FROM coupons
WHERE used_count > max_uses;

-- 6. Payment requests reviewed more than once (should be impossible after the pending guard).
SELECT id, status, reviewed_at, reviewed_by
FROM payment_requests
WHERE reviewed_at IS NOT NULL AND status = 'pending';
```

Expected result for queries 1–6: **zero rows**. Any row is a reconciliation incident requiring owner review before deployment/scale-up.

## 8. Findings

| ID | Finding | Status |
|---|---|---|
| A-01 | Wallet overdraw race | FIXED & VERIFIED |
| A-06 | Manual enrollment non-transactional / invoice collision | FIXED & VERIFIED |
| A-07 | Coupon overuse race | FIXED & VERIFIED |
| C-06 | Cancelled subscription repurchase / serialization | FIXED & VERIFIED |
| C-08 | Admin wallet stale-read overdraw | FIXED & VERIFIED |
| C-09 | Manual enrollment missing payment row | FIXED & VERIFIED |
| C-14 | Rejection not transactional | FIXED & VERIFIED |
| C-17 | Migration 0006 not applied to real PostgreSQL | FIXED & VERIFIED (UAT) |
| C-19 | Backup TLS/snapshot safety | FIXED & VERIFIED |
| C-21 | Retained-UAT wallet balance/ledger drift in 3 synthetic accounts | OPEN (UAT data; root cause documented) |
| C-22 | Public evidence exposed raw UAT UUIDs / snapshot salt | FIXED & VERIFIED (current package) |

## 9. UAT read-only reconciliation result

Executed on the isolated UAT (PostgreSQL 18.7, host fingerprint `6a096723db60bae5`) in one `REPEATABLE READ READ ONLY` transaction. Evidence: `EVIDENCE/uat-financial-reconciliation.txt`.

| Check | Result |
|---|---|
| Wallet balance vs ledger | **FAIL** — 3 accounts, drift 100000 / 100000 / 14900 cents |
| Paid orders without succeeded payment | PASS — 0 rows |
| Paid orders without exactly one invoice | PASS — 0 rows |
| Duplicate active subscriptions | PASS — 0 rows |
| Coupon overuse | PASS — 0 rows |
| Reviewed payment requests still pending | PASS — 0 rows |

The three failing accounts are synthetic-test-domain accounts created within three seconds on 2026-11-19: one has a 100000-cent balance with zero ledger rows; the other two have purchase debits without an opening top-up. The opening balances were inserted directly into `wallet_accounts`, bypassing `wallet_transactions`; no audited app flow creates that state. This is **retained-UAT test-data hygiene**, not a code path in the purchase/top-up/redeem/admin-adjustment flows. No UAT data was modified. Owner should reconcile or reset these accounts under the documented policy before using retained-UAT wallet totals as financial truth.

A clean disposable PostgreSQL UAT database (same migration chain + synthetic seed) returned **zero rows for every financial check**, including wallet/ledger, paid orders/payments, invoices, subscriptions, coupons and payment requests. This validates the code path without erasing or disguising the retained-UAT drift. Evidence: `EVIDENCE/uat-c21-root-cause.txt`, `EVIDENCE/uat-postgres-financial-reconciliation.txt`.

## 10. Residual financial risks

- No automated refund workflow; refunds are manual wallet adjustments (audited).
- Demo self top-up is disabled; if enabled, it credits without a provider settlement by design (demo only).
- Coupon code entropy is adequate for one-use codes but not a substitute for rate limiting; redeem is limited to 10/hour default.
- Production reconciliation was not executed in this audit; the owner should run the queries above and archive the zero-row results before release.
