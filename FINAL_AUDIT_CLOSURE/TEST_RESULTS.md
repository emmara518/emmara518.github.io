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

`npx vitest run` → **20 files, 349/349 tests PASS** in ~13s.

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
| Migration | journal parity, 0006 SQL on PGlite |
| Static closure | 16 assertions covering every source fix |

Full log: `EVIDENCE/unit-349.txt`.

## 3. Local UAT smoke — 38/38

`tests/uat/sprint02-smoke.mjs` against a local Next dev server with a fresh PGlite database, demo/master passwords from env, and all three safety flags false.

```
UAT_SMOKE 38/38
```

Coverage includes: health/catalog/courses, invalid login, student login/me/dashboard/wallet, learning room, zero/negative/excessive watch, unauthenticated progress, exam room/clock/answer secrecy/foreign question/submission/replay, logout/session invalidation, teacher admin/financial/invitation denial, parent login/children/admin denial, admin login/users, registration disabled, top-up disabled, invitation create/setup/replay/new login.

Full log: `EVIDENCE/uat-38-final.txt`.

## 4. Migration 0006 on PGlite

Procedure: execute the full `SCHEMA_SQL` bootstrap into a fresh PGlite, then execute every statement of `drizzle/0006_closure_integrity.sql` split on `--> statement-breakpoint`.

Result:

```
TABLES assistant_permissions,community_post_likes
INDEXES community_post_likes_unique,student_invitations_pending_email_unique
CREATED_BY_FK_COUNT 1
```

Evidence: `EVIDENCE/migration-0006-pglite.txt`.

This proves SQL syntax and idempotent behavior on a PostgreSQL-compatible engine. It does **not** replace a real PostgreSQL UAT migration (C-17).

## 5. Recovered real-infrastructure evidence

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

## 6. Production read-only checks

| Check | Result |
|---|---|
| Health / version / home / courses / catalog / login / setup / manifest / robots / sitemap | 200 |
| Anonymous protected APIs | 401 |
| Unknown route | 404 |
| Anonymous `/admin`, `/dashboard` | 200 + no-store redirect shell (`NEXT_REDIRECT` meta refresh), no data |
| HSTS / nosniff / CSP | present |
| CORS on API | `*` on deployed `26aebcc` (candidate fixes) |

Evidence: `EVIDENCE/production-baseline.txt`.

## 7. Not run (and why)

| Test | Reason |
|---|---|
| Authenticated Production admin UI | Owner credential not used |
| Real payment-provider acceptance | No approved test credentials/test mode |
| Production load/soak/chaos | Explicitly prohibited |
| Migration 0006 on real PostgreSQL | No UAT DB credential in this environment; owner action |
| Production DB reconciliation queries | No Production DB credential; queries supplied for owner |
| Demo-account inventory/rotation | Owner-only; no Production DB access |

## 8. Verdict

- Candidate code: **green** on static gates, 349 unit/integration tests, 38/38 UAT, build and PGlite migration.
- Real-PostgreSQL application of 0006 and Production deployment remain owner gates. No test result in this file should be read as a Production certification.
