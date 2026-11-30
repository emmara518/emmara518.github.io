# Test Results

**Candidate:** `audit/closure-26aebcc` @ `a586827`  
**Run date:** 2026-11-29  
**Environment:** local Windows, isolated PGlite, local Next dev for UAT, no Production writes.

## 1. Static gates

| Gate | Command | Result |
|---|---|---|
| TypeScript | `npm run typecheck` | **PASS** (0 errors) |
| ESLint | `npm run lint` | **PASS** — 0 errors, 1 pre-existing warning in untracked `tests/ultra/fixtures/k6-ultra-smoke.js` |
| Production build | `npm run build` | **PASS** — Next.js 16.2.6, 45 app routes, standalone output |

Build log: `EVIDENCE/build.txt`. Lint log: `EVIDENCE/lint.txt`.

The build prints PGlite “Aborted()” warnings during static page collection because the build phase intentionally runs without a production DB; the build completes successfully and the standalone output is produced. This is pre-existing behavior, not a new failure.

## 2. Unit + integration

`npx vitest run` → **22 files, 369/369 tests PASS** in ~20s.

| Area | Representative tests |
|---|---|
| RBAC | 90 tests in `rbac.test.ts`; 31 in `admin-permissions.test.ts` |
| Contracts | 83 tests in `contracts.test.ts` |
| Auth/crypto | bcrypt, session hash, legacy upgrade, demo credential guard |
| Exam | timing, policy, attempt start, foreign answer rejection, duplicate submit, prerequisite score |
| Finance | wallet competing purchases, coupon final use, conditional debit, subscription reactivation, manual enrollment chain |
| Community | repeated like dedupe, group/status authorization |
| Invitations | token hashing, replay, expiry, duplicate live email (`23505`) |
| Storage | key prefix, MIME, TTL, legacy path guards |
| Migration | journal parity, 0006 SQL on PGlite, invitation cleanup scenarios (`migration-0006-invitations.test.ts`, 8 tests) |
| Backup safety | TLS policy, CA loading, `verify-full` normalization, `REPEATABLE READ READ ONLY`, COMMIT/ROLLBACK, restore confirmation (`backup-safety.test.ts`, 12 tests) |
| Static closure | 16 assertions covering every source fix |

Full log: `EVIDENCE/unit-369.txt`.

## 3. Local UAT smoke — 38/38

`tests/uat/sprint02-smoke.mjs` against a local Next dev server with a fresh PGlite database, demo/master passwords from env, and all three safety flags false.

```
UAT_SMOKE 38/38
```

Coverage includes: health/catalog/courses, invalid login, student login/me/dashboard/wallet, learning room, zero/negative/excessive watch, unauthenticated progress, exam room/clock/answer secrecy/foreign question/submission/replay, logout/session invalidation, teacher admin/financial/invitation denial, parent login/children/admin denial, admin login/users, registration disabled, top-up disabled, invitation create/setup/replay/new login.

Full log: `EVIDENCE/uat-38-final.txt`.

## 3b. Real PostgreSQL 38/38 — disposable UAT database

A dedicated disposable database was created in the same Neon UAT project:

- Database: `dros_uat_stage1b_1795998978836_fe692a` (dropped after tests).
- PostgreSQL 18.7; `neondb_owner`; host fingerprint `7a8da98a1cbf855a` (unpooled UAT).
- Production fingerprint `ef0a4c8ba070c982`; `sameHost=false`.
- Full migration chain 0000–0006 + idempotent `SCHEMA_SQL` bootstrap.
- Synthetic demo fixtures only; no real student data copied.
- Code commit at run: `27f0b7212de80d2d79fcf5fd8003c292195758e7`.

```
UAT_SMOKE 38/38
```

All 38 checks passed against real PostgreSQL. Evidence: `EVIDENCE/uat-postgres-38-final.txt`; identity: `EVIDENCE/disposable-pg-identity.txt`; migration/seed: `EVIDENCE/disposable-pg-migration.txt`.

## 4. Migration 0006 on PGlite

Procedure: execute the full `SCHEMA_SQL` bootstrap into a fresh PGlite, then execute every statement of `drizzle/0006_closure_integrity.sql` split on `--> statement-breakpoint`.

Result:

```
TABLES assistant_permissions,community_post_likes
INDEXES community_post_likes_unique,student_invitations_pending_email_unique
CREATED_BY_FK_COUNT 1
```

Evidence: `EVIDENCE/migration-0006-pglite.txt`.

This proves SQL syntax and idempotent behavior on a PostgreSQL-compatible engine. It is **not** the primary real-PostgreSQL evidence; that follows.

## 5. Migration 0006 on real PostgreSQL UAT — APPLIED

**Environment:** existing isolated Neon UAT `dros-math-uat-db`, database `neondb`, user `neondb_owner`, host fingerprint `6a096723db60bae5`, PostgreSQL **18.7**. Production host fingerprint `ef0a4c8ba070c982`; `sameHost=false`.

### Preflight

- Drizzle journal was **absent** (UAT was bootstrapped from `SCHEMA_SQL`).
- Schema comparison against a fresh full-migration canary: only `assistant_permissions` and `community_post_likes` were missing; no missing columns.
- Invitation state: 0 live-valid, 4 live-expired, 3 consumed, 0 revoked, 0 duplicate live groups.
- Provider-native Neon snapshot: **NOT AVAILABLE** (`neonctl` requires browser auth; no `NEON_API_KEY`).

### Backup

- Fixed logical backup: one `REPEATABLE READ READ ONLY` transaction, TLS verified, checksum written.
- SHA-256 `8AC87D0D6A3501B6D5D513C77FA2E745DD6BFAF230D3FAE399ECCCA61536F472`.
- 37 table row counts matched UAT after migration; artifact kept outside the repo (sensitive).

### Apply

- Journal baseline 0000–0005 recorded with exact file hashes and journal timestamps after schema equivalence was proven.
- Migration **0006 applied by the Drizzle `migrate()` runner** (not manual SQL execution).
- Result: journal 7/7; `assistant_permissions`, `community_post_likes`, both unique indexes, exactly one `created_by` FK (`ON DELETE SET NULL`), assistant enum present; duplicate live invitation groups 0.
- A clean canary also ran the full 0000→0006 chain and synthetic invitation cleanup scenarios on PostgreSQL 18.7: all PASS.

Evidence: `EVIDENCE/uat-migration-preflight.txt`, `EVIDENCE/uat-schema-compare.txt`, `EVIDENCE/uat-migration-0006-postgres.txt`, `EVIDENCE/uat-canary-0006-postgres.txt`, `EVIDENCE/uat-post-migration-validation.txt`.

## 6. Financial reconciliation

### Retained UAT — C-21 still OPEN

Read-only, one `REPEATABLE READ READ ONLY` transaction.

| Check | Result |
|---|---|
| Wallet balance vs ledger | **FAIL** — 3 synthetic accounts: drift 100000, 100000, 14900 cents |
| Paid orders without succeeded payment | PASS (0 rows) |
| Paid orders without exactly one invoice | PASS (0 rows) |
| Duplicate active subscriptions | PASS (0 rows) |
| Coupon overuse | PASS (0 rows) |
| Reviewed payment requests still pending | PASS (0 rows) |

Root cause: direct opening-balance insert at fixture creation on 2026-11-19, bypassing `wallet_transactions`; the accounts are synthetic-test-domain with no phone/guardian/session/audit and no app flow that creates this state. Retained UAT is not mutated. Evidence: `EVIDENCE/uat-c21-root-cause.txt`, `EVIDENCE/uat-financial-reconciliation.txt` (sanitized to UAT-ACCOUNT-01..03).

### Clean disposable PostgreSQL — all zero

| Check | Result |
|---|---|
| Wallet balance vs ledger | PASS — 0 rows |
| Paid orders without succeeded payment | PASS — 0 rows |
| Paid orders without exactly one invoice | PASS — 0 rows |
| Duplicate active subscriptions | PASS — 0 rows |
| Coupon overuse | PASS — 0 rows |
| Reviewed payment requests still pending | PASS — 0 rows |
| Duplicate live invitation groups | PASS — 0 rows |
| Invitation concurrency | PASS — 1 insert, 1 `23505`, 1 live row |

Evidence: `EVIDENCE/uat-postgres-financial-reconciliation.txt` (counts only, no user identifiers).

## 6b. Evidence security and TLS

- Public evidence scan: PASS — no high-risk credentials; raw UAT UUIDs/emails/salts sanitized (C-22). `EVIDENCE/public-evidence-scan.txt`.
- TLS integration with installed `pg`: PASS — `sslmode=require` normalized to `verify-full`, `rejectUnauthorized:true`, client socket TLSv1.3. `EVIDENCE/postgres-tls-validation.txt`.

## 7. Recovered real-infrastructure evidence

From Sprint 04 (still valid unless contradicted by current source):

| Test | Result |
|---|---|
| Neon UAT migrations 0000–0005 | PASS |
| Session legacy-token upgrade | PASS |
| Invitation concurrent single use | PASS |
| Wallet competing purchases | PASS |
| Coupon final-use concurrency | PASS |
| Invoice/schema constraints | PASS |
| Concurrent enrollment transaction | PASS |
| Exam foreign answer rejection | PASS |
| Exam server-side grading | PASS |
| Exam duplicate/expiry | PASS |
| Video progress integrity | PASS |
| Preview 38/38 | PASS |
| Local real-PostgreSQL 38/38 | PASS |
| Preview actual 429 | PASS |
| Preview private S3 | PASS |
| Preview SSO protection | PASS |

## 8. Production read-only checks

| Check | Result |
|---|---|
| Health / version / home / courses / catalog / login / setup / manifest / robots / sitemap | 200 |
| Anonymous protected APIs | 401 |
| Unknown route | 404 |
| Anonymous `/admin`, `/dashboard` | 200 + no-store redirect shell (`NEXT_REDIRECT` meta refresh), no data |
| HSTS / nosniff / CSP | present |
| CORS on API | `*` on deployed `26aebcc` (candidate fixes) |

Evidence: `EVIDENCE/production-baseline.txt`.

## 9. Not run (and why)

| Test | Reason |
|---|---|
| Complete 38/38 smoke against retained UAT | No retained-UAT login credentials; the required real-PostgreSQL 38/38 was executed on a clean disposable UAT database with synthetic fixtures |
| Authenticated Production admin UI | Owner credential not used |
| Real payment-provider acceptance | No approved test credentials/test mode |
| Production load/soak/chaos | Explicitly prohibited |
| Migration 0006 on Production | Owner-approved maintenance window required (C-16) |
| Production DB reconciliation queries | No Production DB credential; queries supplied for owner |
| Demo-account inventory/rotation | Owner-only; no Production DB access |

## 10. Verdict

- Candidate code: **green** on static gates, **369/369** unit/integration tests, local 38/38, build and PGlite migration.
- **Real PostgreSQL:** migration 0006 applied on retained UAT; clean disposable UAT database passed **38/38**, all financial invariants returned zero rows, invitation concurrency passed, and TLS is explicit `verify-full` with a TLSv1.3 client socket.
- **C-21:** retained-UAT wallet/ledger drift remains OPEN; root cause is documented and the clean disposable database proves the code path is sound. The drift is not disguised or retroactively erased.
- **C-22:** public evidence sanitized; historical exposure in commit `0116b8e` is documented; no history rewrite.
- Production migration/deploy remains an owner gate (C-16). No test result in this file should be read as a Production certification.
