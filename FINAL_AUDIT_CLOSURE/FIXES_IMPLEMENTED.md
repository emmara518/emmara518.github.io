# Fixes Implemented

**Branch:** `audit/closure-26aebcc`  
**Commit:** `a586827` — `fix(audit): close authorization, financial and integrity findings`  
**Base:** `26aebcc`  
**Deployment status:** not deployed; Production remains `26aebcc`.

## 1. Authorization

### C-01 — Assistant console role no longer grants content access

- **New:** `src/lib/content-access.ts` — `hasStaffPermission(user, permission)`.
  - `admin` and `teacher` are trusted teaching roles.
  - `assistant` must hold the exact granular permission.
  - everyone else denied.
- **Changed:**
  - `src/app/api/v1/files/[id]/route.ts` → `content.view`.
  - `src/app/api/v1/community/replies/[id]/media/route.ts` → `community.manage`.
  - `src/lib/services/community.service.ts` → `community.manage` for `canAccess`, `canAccessGroup`, `canPostInGroup`.
  - `src/lib/services/assignments.service.ts` → `assignments.manage`.
- **Tests:** `tests/unit/content-access.test.ts` (4), `tests/unit/closure-fixes.test.ts` static routes.

### C-03 — Community group/status authorization

- `listPosts` validates the group exists, belongs to the course, and is accessible; adds approved-or-own status filter.
- `listCommunityFeed` validates `groupId` with `canAccessGroup`; returns only approved posts or the author’s own.
- `likePost` authorizes by group when present (fixes null-course public groups) and blocks non-approved posts.
- Reply media authorizes by group scope before course subscription.
- **Tests:** static assertions; existing 38/38 community smoke paths.

## 2. Financial integrity

### C-08 — Admin wallet conditional debit

`src/app/api/v1/admin/users/[id]/wallet/route.ts` now performs the non-negative guard inside the `UPDATE`:

```sql
UPDATE wallet_accounts
SET balance_cents = balance_cents + :amount
WHERE id = :id AND balance_cents + :amount >= 0
```

No row → `INSUFFICIENT_BALANCE`. The stale pre-lock balance check was removed.
**Test:** concurrent conditional-debit integration test ends at 200, never negative.

### C-06 — Subscription repurchase and serialization

`src/lib/services/billing.service.ts`:

- Locks the course row before the subscription check in `purchaseCourse` and course-access `redeemCode`.
- Reads the single subscription row regardless of status.
- Active → 409 `ALREADY_ENROLLED`.
- Cancelled/expired → update the same row to active (new order for purchase; no duplicate row).
- **Test:** cancelled-subscription reactivation integration test; real-PG concurrent enrollment evidence.

### C-09 — Manual enrollment payment row

`src/app/api/v1/admin/billing/manual-enroll/route.ts` inserts `payments(provider=manual, amount, succeeded, reference=invoiceNumber)` in the existing transaction.

### C-14 — Rejection transaction

`src/lib/services/payment-requests.service.ts`: reject path now uses one transaction for the pending-only update and the notification.

## 3. Exam / assignment integrity

### C-02 — Prerequisite passing score

`src/lib/services/exams.service.ts` loads the prerequisite exam’s `passingScore` and evaluates the prerequisite attempt against it, not the target exam’s score.
**Test:** integration test with prerequisite 50 and target 100; 50% attempt opens the target.

### C-05 — Assignment resubmission

`src/lib/services/assignments.service.ts`:

- Rejects a closed due date (`ASSIGNMENT_CLOSED`).
- Rejects resubmission after grading (`ALREADY_GRADED`), so a score cannot be erased.
- Requires a published course.
- Rejects negative/non-integer grades (`SCORE_INVALID`).

## 4. Parent / invitations

### C-07 — Parent auto-link flag

`src/app/api/v1/auth/register-parent/route.ts` now requires both `PUBLIC_REGISTRATION_ENABLED` and `AUTO_PARENT_LINK_ENABLED`; otherwise `PARENT_LINK_DISABLED`. `parent.service.linkParentByGuardianPhone` trims the phone.

### A-20 / C-10 — Invitation uniqueness and schema drift

- `src/db/schema.ts`: partial unique index `student_invitations_pending_email_unique` on live email; `assistant_permissions` table; `community_post_likes` table.
- `src/lib/student-invitations.ts`: revoke expired live rows before insert; translate `23505` to `INVITATION_PENDING` 409.
- `src/db/init-sql.ts`: canonical assistant/like tables, named invitation FK, partial unique index.
- **Migration 0006** (`drizzle/0006_closure_integrity.sql`):
  - `ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'assistant'`.
  - `assistant_permissions` and `community_post_likes`.
  - Deduplicate live invitations with **valid-first** ordering: keep the newest still-valid row; if none is valid, keep the newest expired row. This prevents a newer expired duplicate from displacing a still-valid older invitation.
  - Create the partial unique index on live email.
  - Drop every `student_invitations.created_by` FK and add exactly one named `ON DELETE SET NULL` FK to `users(id)`.
- **Evidence:** `EVIDENCE/migration-0006-pglite.txt`; `EVIDENCE/uat-migration-0006-postgres.txt`; `tests/unit/migration-0006-invitations.test.ts` (8 SQL-level scenarios).

## 5. Abuse / browser hardening

### A-21 / C-11 — Rate limits

`src/lib/http.ts` adds `upload` (10/h), `post` (20/h), `like` (60/h) default buckets with defensive env parsing.
Applied to:

- `POST /api/v1/me/payment-requests` — `upload`.
- `POST /api/v1/courses/[slug]/posts` — `post`.
- `POST /api/v1/posts/[id]/like` — `like`.
- `POST /api/v1/me/wallet/topup` — `api` per user.

### A-24 (CORS part) — CORS

`next.config.ts` removes `Access-Control-Allow-Origin: *`. If `NEXT_PUBLIC_APP_URL` is a valid URL, its origin is the only allowed API origin and `Vary: Origin` is added; otherwise no CORS header is emitted. Same-origin calls are unaffected.

### A-29 — Service worker

`public/sw.js` no longer caches `/` or any HTML navigation. HTML is network-only with a static 503 fallback; only immutable static assets are cached.

### A-30 — Drizzle config

- Deleted `drizzle.config.json` (contained a local placeholder credential, no real secret).
- Added `drizzle.config.ts` reading `DATABASE_URL`; generation works without credentials.

## 6. Backup / restore safety (C-19)

- New `scripts/lib/db-safety.mjs`:
  - `buildSslConfig` always sets `rejectUnauthorized:true` for remote hosts; supports `PGSSLROOTCERT` / `DATABASE_SSL_CA`; rejects `sslmode=disable|no-verify|allow|prefer`.
  - `targetIdentity` prints only a host fingerprint, database and user.
  - `withConsistentReadOnlySnapshot` runs `BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY`, verifies `transaction_isolation`/`transaction_read_only`, `COMMIT`s on success and `ROLLBACK`s on every failure.
- `scripts/backup-db.mjs`: one consistent snapshot; sensitive artifact with owner-only file mode; no URL/credential output; artifact marked `"sensitive": true`.
- `scripts/restore-db.mjs`: same TLS policy; requires `--confirm` and `RESTORE_CONFIRM=YES`; checksum required; one transaction with `ROLLBACK`; no automatic restore.
- `docs/BACKUP-RECOVERY.md`: privacy, TLS, snapshot, restore-confirmation and UAT/Production boundary rules.

## 7. Tests added

| File | Tests | Covers |
|---|---:|---|
| `tests/unit/content-access.test.ts` | 4 | Admin/teacher/assistant/student permission decisions |
| `tests/unit/closure-fixes.test.ts` | 16 | Static regression for every source fix |
| `tests/unit/sprint02-integration.test.ts` | +2 (13 total) | Likes, prerequisite, reactivation, invitation uniqueness, conditional wallet debit |
| `tests/unit/phase-b-static.test.ts` | updated | Parent requires both flags |
| `tests/unit/migration-journal.test.ts` | existing | 0006 journal/file parity |
| `tests/unit/backup-safety.test.ts` | 11 | TLS/CA, snapshot isolation, COMMIT/ROLLBACK, restore confirmation |
| `tests/unit/migration-0006-invitations.test.ts` | 8 | Multiple valid, valid-vs-expired, all-expired, consumed/revoked, concurrency, FK, enum, idempotence |

## 8. Files changed

Stage 1A adds the backup-safety helper/tests, the migration SQL fix, the UAT preflight/apply/reconciliation scripts, and the Stage 1A evidence. The code candidate remains based on `a586827`; the Stage 1A commit is recorded in `EVIDENCE/git-baseline.txt` after commit. No Production file, secret, environment variable, deployment or database was changed.
