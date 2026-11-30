# Release Baseline — DROS MATH Closure

**Audit date:** 2026-11-30  
**Audit branch:** `audit/closure-26aebcc`  
**Original source closure:** `a586827`  
**Canonical candidate:** `8d2f45d1ae943505aaed407ab64c124d3466d9a2`  
**Base release commit:** `26aebcc687dedf1bd1d7deb68b106fd96a2683a3`  
**Production alias:** `https://emmara518-github-io.vercel.app`  
**Production deployment:** `dpl_mehgAmxWsQvcpS7LmQ4hwDyRs9Kw` (`target=production`, `status=READY`)  
**Production release endpoint:** `{"release":"26aebcc","environment":"production"}`  
**Preview deployment:** `dpl_9nedwtjKaTQp2qfnNM3n7NtmXKVM` (`target=preview`, `status=READY`)  
**Source package:** `D:\DROS-MATH-PRODUCTION-CERTIFICATION-26aebcc\dros-math-26aebcc-source.zip`  
**Package SHA-256:** `32CD2B5EAF24C13D57B8377A9627C96278C9FAA4D5D967B85E6DDA63ED8B0B4F` (matches `SHA256SUMS.txt`)

## 1. Four distinct states (do not conflate)

| State | Identity | What it means |
|---|---|---|
| Deployed Production | `26aebcc` / `dpl_mehgAmxWsQvcpS7LmQ4hwDyRs9Kw` | Live release. It does **not** contain the closure fixes. |
| Audit / release-candidate branch | `audit/closure-26aebcc` / `8d2f45d1ae943505aaed407ab64c124d3466d9a2` | Source fixes + migration 0006 + tests + evidence. Runtime-identical to tested `27f0b72`. |
| Preview release candidate | `dpl_9nedwtjKaTQp2qfnNM3n7NtmXKVM` / `8d2f45d` | READY Preview, target preview, SSO-protected, isolated UAT resources. Not Production. |
| QA-verified code | `8d2f45d` runtime + Stage 1A/1B evidence | 369 unit/integration, real-PostgreSQL 38/38 on disposable UAT, clean financial reconciliation, TLSv1.3. |

**No Production deployment, promotion, rollback, redeploy, migration, secret change, owner login, or real payment was performed during this audit.**

## 2. Production read-only baseline

Captured 2026-11-29. Full output: `EVIDENCE/production-baseline.txt`.

| Check | Result |
|---|---|
| `/api/health` | 200 |
| `/api/health/version` | 200 — release `26aebcc`, environment `production` |
| `/` | 200 |
| `/courses` | 200 |
| `/api/v1/courses` | 200 |
| `/api/v1/catalog` | 200 |
| `/login` | 200 |
| `/setup-password` | 200 |
| `/manifest.webmanifest` | 200 |
| `/robots.txt` | 200 |
| `/sitemap.xml` | 200 |
| Unknown route | 404 |
| Anonymous `/api/v1/me/dashboard` | 401 |
| Anonymous `/api/v1/admin/users` | 401 |
| HSTS | `max-age=63072000; includeSubDomains; preload` |
| `X-Content-Type-Options` | `nosniff` |
| CSP | Present; contains `unsafe-inline` and `unsafe-eval` |
| `Access-Control-Allow-Origin` on API | `*` (deployed release only; fixed on candidate) |

### Anonymous console behavior (important nuance)

`/admin` and `/dashboard` return **HTTP 200** with `Cache-Control: private, no-store` and a Next.js `NEXT_REDIRECT` marker plus `<meta http-equiv="refresh" content="1;url=/login?next=...">`. The body is a loading/redirect shell, not admin or student data. This is functionally a login redirect with a 200 transport status, not an unauthenticated data exposure. It should not be described as a 307 redirect.

## 3. UAT / Preview infrastructure recovered

From `D:\DROS-MATH-SPRINT04-017ed69\SPRINT04-INFRASTRUCTURE-REPORT.md` and `REAL-POSTGRESQL-REGRESSION.md`:

- Isolated Neon PostgreSQL UAT `dros-math-uat-db` — migrations 0000–0005 applied.
- Isolated Upstash Redis UAT — real 429 accepted.
- Private AWS S3 UAT bucket — upload 201, signed URL 302, unsigned direct 403.
- Preview-only environment scopes; Production database/Redis/S3/payment values removed from Preview.
- Vercel Deployment Protection SSO active; unauthenticated Preview returns 302 challenge.
- Preview 38/38 smoke; local real-PostgreSQL 38/38; real-PostgreSQL core regression 10/10.
- Production and UAT databases are separate hosts (`sameHost=false`).

## 4. Production data volumes (prior verified snapshot)

Last verified snapshot from the prior production certification: **6 users, 6 courses, 3 exams, 2 attempts, 3 sessions**. This audit did not re-query the Production database because no Production DB credential is present in this environment; the read-only Postgres MCP profile failed with `ENOTFOUND`. Do not treat these counts as a fresh 2026-11-29 measurement.

## 5. Safety invariants observed

- No Production writes or migrations.
- No Production secrets printed, copied, or packaged.
- No owner/admin credential used.
- No real payment executed.
- No load, soak, chaos, or destructive test against Production.
- All 38 pre-existing untracked QA artifacts were preserved; nothing was reset, cleaned, stashed, or history-rewritten.
- The code commit contains only closure source/tests/migration/config changes; QA artifacts remain untracked.

## 6. Stage 1A UAT migration status

- Existing isolated Neon UAT `dros-math-uat-db` / `neondb` / `neondb_owner` / host fingerprint `6a096723db60bae5`; PostgreSQL **18.7**.
- Production host fingerprint `ef0a4c8ba070c982`; `sameHost=false`.
- Fixed logical backup: `REPEATABLE READ READ ONLY`, TLS verified, SHA-256 `8AC87D0D6A3501B6D5D513C77FA2E745DD6BFAF230D3FAE399ECCCA61536F472`.
- Migration 0006 applied through the Drizzle runner after journal baseline reconciliation; journal 7/7; schema/index/FK/enum PASS.
- Retained-UAT financial reconciliation: 5/6 PASS; C-21 (3 synthetic wallet accounts with opening-balance/ledger drift) remains OPEN with root cause documented. Clean disposable reconciliation is all zero.
- Real-PostgreSQL **38/38**: PASS on a clean disposable UAT database (PostgreSQL 18.7); retained-UAT 38/38 was not run because its credentials were unavailable.
- Public evidence sanitized (C-22); historical exposure in commit `0116b8e` documented, no history rewrite.
- Production remains `26aebcc`; no Production connection, migration, deploy or merge.

## 7. Baseline conclusion

The deployed Production release is **identifiable and healthy at the core**: release `26aebcc`, production deployment READY, public pages and anonymous APIs behave correctly. It is **not** the release candidate described in this audit and does not contain the closure fixes or migration 0006. See `PRODUCTION_CERTIFICATION.md` for the exact certification boundary.
