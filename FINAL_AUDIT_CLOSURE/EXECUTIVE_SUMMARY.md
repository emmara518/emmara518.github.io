# Executive Summary — DROS MATH Master Audit & Final Release Closure

**Date:** 2026-11-30  
**Scope:** Recover the prior A-01…A-30 and N-01…N-16 audits, verify the current Production baseline independently, finish Parent/Student/Payment, authorization, financial, exam, community, file and infrastructure audits, fix confirmed source defects on a dedicated branch with regression tests, and issue an honest closure decision.  
**Branch:** `audit/closure-26aebcc`  
**Original source closure:** `a586827`  
**Canonical candidate (full SHA):** `8d2f45d1ae943505aaed407ab64c124d3466d9a2`  
**Preview:** `dpl_9nedwtjKaTQp2qfnNM3n7NtmXKVM` — READY, target preview  
**Base Production release:** `26aebcc`

## Decision (single required value)

> **Stage 2 release gate: `PREVIEW VALIDATED — PENDING PRODUCTION OWNER ACTIONS`**
>
> The A–D certification decision remains **B — RELEASE CANDIDATE READY — PENDING OWNER ACTIONS** because Production is still `26aebcc`.

This decision applies to the **audit branch / release candidate**. The deployed Production release `26aebcc` is **not** certified for closure: it predates the fixes and migration in this report. It remains a healthy, identifiable baseline only.

## What was recovered and verified

- All prior A-01…A-30 and N-01…N-16 findings were recovered from the original register and the Sprint 02/03 remediation registers, then re-checked against current source and evidence. The register has **67 entries**: 30 A-series + 16 N-series + 21 C-series. A-24 is one finding with a fixed CORS part and an accepted CSP residual. H-26/H-27/H-28 are documented as UAT labels, not findings.
- Production identity was independently re-verified: health 200, release endpoint `26aebcc` / `production`, deployment `dpl_mehgAmxWsQvcpS7LmQ4hwDyRs9Kw` target production/READY, package SHA-256 `32CD2B5E…0B4F` (matches `SHA256SUMS.txt`).
- The full API surface was inventoried: **88 route handlers**, including **55 admin routes** (25 Super-Admin-gated, 30 granular-permission-gated) and **33 non-admin routes**. Every admin route has a server-side gate.
- Parent, student, payment, exam, community, file and admin lifecycles were audited endpoint by endpoint. The route-by-route result is in `API_AUTHORIZATION_MATRIX.md`.

## Confirmed defects fixed on the candidate

| ID | Severity | Defect | Status |
|---|---|---|---|
| C-01 | High | Assistants with zero grants were treated as content admins for files, community and assignment lists | FIXED & VERIFIED |
| C-03 | High | Community group/status authorization gaps (group id filter bypass, custom-group post listing, pending-post exposure, reply media) | FIXED & VERIFIED |
| C-08 | High | Admin wallet debit checked a stale balance before locking, allowing concurrent overdraw | FIXED & VERIFIED |
| C-02 | Medium | Exam prerequisite was evaluated against the target exam’s passing score | FIXED & VERIFIED |
| C-04 | Medium | Repeated likes inflated the public counter | FIXED & VERIFIED |
| C-05 | Medium | Assignment resubmission erased grades and ignored the due date | FIXED & VERIFIED |
| C-06 | Medium | Cancelled subscriptions could not be repurchased; purchase/redemption needed explicit serialization | FIXED & VERIFIED |
| C-07 | Medium | Parent self-registration ignored the auto-link feature flag | FIXED & VERIFIED |
| C-09 | Low/Medium | Manual enrollment did not create a payment row | FIXED & VERIFIED |
| C-10 | Medium | Assistant schema, invitation uniqueness and duplicate FK drift were not canonical migrations | FIXED & VERIFIED |
| C-11 | Low | Payment proof, post, like and top-up mutations lacked dedicated rate limits | FIXED & VERIFIED |
| C-14 | Low | Payment-request rejection was not transactional | FIXED & VERIFIED |
| C-19 | High | Backup/restore disabled TLS validation and lacked a consistent snapshot | FIXED & VERIFIED |
| C-20 | Medium | Existing UAT lacked a Drizzle journal; runner would replay non-idempotent 0000 | FIXED & VERIFIED |
| C-22 | Medium | Public evidence exposed raw UAT UUIDs and snapshot salt/ids | FIXED & VERIFIED (historical exposure documented) |

The prior P0/P1 controls (wallet overdraw, PGlite fallback, exam races/timing, coupon race, session hashing, rate limits, manual enrollment, TLS, private storage, Preview isolation, etc.) remain fixed and verified by prior real-PostgreSQL/Preview evidence plus current tests.

## Verification results

| Gate | Result |
|---|---|
| TypeScript | PASS |
| ESLint | PASS — 0 errors (1 pre-existing warning in an untracked k6 fixture) |
| Unit + integration | **369/369 PASS** (22 files) |
| Local UAT smoke | **38/38 PASS** |
| Real PostgreSQL UAT smoke | **38/38 PASS** on a clean disposable UAT database (PostgreSQL 18.7) |
| Production build | PASS — Next.js 16.2.6, 45 app routes, standalone output |
| Migration 0006 SQL | PASS on PGlite **and** real PostgreSQL 18.7 |
| Migration 0006 UAT | **APPLIED** to `dros-math-uat-db`; journal 7/7; schema/index/FK checks PASS |
| UAT backup | PASS — REPEATABLE READ READ ONLY, checksum match, 37/39 table counts consistent |
| Retained-UAT reconciliation | 5/6 checks PASS; **C-21 OPEN** — 3 synthetic test accounts have opening-balance/ledger drift, root cause documented |
| Clean disposable reconciliation | **All checks zero rows** — wallet/ledger, payments, invoices, subscriptions, coupons, payment requests |
| Evidence security | PASS — raw UUIDs/emails/salts sanitized; no high-risk credentials; historical exposure documented (C-22) |
| TLS integration | PASS — `pg` client TLSv1.3, `verify-full`, `rejectUnauthorized:true` |
| Preview deployment | READY `dpl_9nedwtjKaTQp2qfnNM3n7NtmXKVM` at `8d2f45d`, target preview, isolated, SSO active |
| Preview security smoke | PASS read-only; C-23 OPEN (CORS/app URL points to feat/prod-hardening alias) |
| Production read-only | Public pages/APIs 200; anonymous protected APIs 401; unknown 404; no data in anonymous console shell |

## What is still open (honest list)

- **A-12 (High, owner):** Production demo-account inventory/rotation. No Production DB credential was available in this environment; status must be verified by the owner.
- **C-16 (release blocker):** The candidate fixes and migration 0006 are **not deployed to Production**. UAT has 0006; the live `26aebcc` release does not.
- **C-15 (High if enabled, owner):** Parent registration still uses the guardian phone as the only credential. Both parent flags are fail-closed; do not enable until OTP/verification exists.
- **A-23:** No self-service password reset; admin-only recovery is the current policy.
- **A-24 (CSP part):** still needs `unsafe-inline` for Next.js hydration; accepted risk pending a nonce-based CSP project. The CORS part is fixed on the candidate.
- **A-25 / A-26 / A-27 / A-28:** Pagination, admin-overview error surfacing, invitation delivery policy and disabled-UI states remain operational improvements.
- **C-18:** Per-question exam timing is enforced cumulatively at submit time; the current UI submits all answers at the end, so an early answer can be rejected if the student submits after its individual deadline. Product decision required.
- **C-21:** Retained-UAT financial reconciliation found 3 synthetic wallet accounts with direct opening-balance/ledger drift. Root cause is a fixture insert, not an app flow; no data was modified.
- **C-23:** Preview `NEXT_PUBLIC_APP_URL`/CORS points to the `feat/prod-hardening` branch alias rather than the canonical audit alias; Preview invitation setup URL is misconfigured. Owner must correct branch-scoped env; no project-wide env change was made.
- **N-12:** The read-only PostgreSQL MCP profile still fails `ENOTFOUND`; UAT work used the explicit approved `UAT_*` environment instead.

## No overclaim

This report does **not** claim 100% security, 100% completeness, or Production certification of `26aebcc`. It claims exactly what the evidence supports: the candidate code is tested and ready for owner-reviewed deployment, and the live Production baseline is healthy but predates the closure fixes. The current evidence package is sanitized, but the historical UUID exposure in commit `0116b8e` remains in Git history because no rewrite was authorized (C-22).

