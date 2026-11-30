# Production Certification

**Certification date:** 2026-11-30  
**Deployed release:** `26aebcc687dedf1bd1d7deb68b106fd96a2683a3`  
**Deployment:** `dpl_mehgAmxWsQvcpS7LmQ4hwDyRs9Kw` — target production, READY  
**Production alias:** `https://emmara518-github-io.vercel.app`  
**Candidate:** `audit/closure-26aebcc` @ `8d2f45d1ae943505aaed407ab64c124d3466d9a2` (Preview READY; not deployed to Production)

## Decision

> **Stage 2 release gate: `PREVIEW VALIDATED — PENDING PRODUCTION OWNER ACTIONS`**
>
> The A–D certification decision remains **B — RELEASE CANDIDATE READY — PENDING OWNER ACTIONS** because Production is still `26aebcc`.

This is a decision about the **release candidate**, not a retroactive certification of the deployed `26aebcc` artifact.

### Why B

- All confirmed **source** defects from this closure pass are fixed on the candidate and covered by regression tests.
- Static gates, **369/369** unit/integration tests, local 38/38, build and PGlite migration are green.
- Migration 0006 is applied and verified on real PostgreSQL 18.7 UAT (journal 7/7, schema/index/FK/enum PASS); the fixed backup and explicit TLSv1.3 integration are verified.
- Full **38/38** passed on a clean disposable real-PostgreSQL UAT database; all financial invariants returned zero rows there.
- Preview deployment `dpl_9nedwtjKaTQp2qfnNM3n7NtmXKVM` is READY at canonical `8d2f45d`, isolated from Production, SSO-protected; read-only security/auth smoke passed with C-23 (branch-scoped app URL/CORS) OPEN.
- The remaining items are owner/release actions: apply 0006 to Production, deploy the candidate, verify demo accounts, reconcile C-21 retained-UAT test data, fix C-23 Preview env, and decide parent OTP/password reset/CSP backlog.
- No Critical or High **confirmed implementation** defect remains unfixed on the candidate; C-15 is a design risk and C-16 is a deployment gap.

### Why not A

A (`PRODUCTION CORE VALIDATED`) would require the deployed Production artifact to contain the verified controls. It does not:

- Deployed `26aebcc` still contains C-01 (assistant content bypass), C-03 (community group/status leaks) and C-08 (admin wallet stale-read overdraw), plus the other candidate fixes.
- Migration 0006 is applied to UAT, but **not to Production**; Production remains on `26aebcc`.
- A-12 (demo accounts) is unverified.
- C-15 (parent phone-only credential) remains a design risk while the feature is enabled.

### Why not C

C (`SECURITY / RELEASE BLOCKED`) would be correct if the candidate had an unfixed Critical/High source defect or if the remaining work were not actionable. Here the candidate is green, the release path is defined, and the owner actions are concrete. C remains the correct label **for deploying the current `26aebcc` artifact as the closure release**; it is not the label for the candidate.

### Why not D

The audit is complete enough to decide: 88/88 routes reviewed, all prior findings recovered, all domains audited, all confirmed source defects either fixed or explicitly listed as open/accepted/not verified.

## Production read-only verification

| Check | Result |
|---|---|
| `/api/health` | 200 |
| `/api/health/version` | 200 — `{"release":"26aebcc","environment":"production"}` |
| Homepage | 200 |
| `/courses` + `/api/v1/courses` + `/api/v1/catalog` | 200 |
| `/login` + `/setup-password` | 200 |
| `/manifest.webmanifest` + `/robots.txt` + `/sitemap.xml` | 200 |
| Unknown route | 404 |
| Anonymous `/api/v1/me/dashboard` + `/api/v1/admin/users` | 401 |
| Anonymous `/admin`, `/dashboard` | 200 redirect shell (`NEXT_REDIRECT` meta refresh, no-store, no data) |
| HSTS | present |
| `X-Content-Type-Options` | `nosniff` |
| CSP | present; `unsafe-inline`/`unsafe-eval` remain |
| API CORS | `*` on deployed release (candidate fixes) |

Full output: `EVIDENCE/production-baseline.txt`. Deployment inspection: `EVIDENCE/vercel-deployment.txt`.

## What is certified

- The deployed `26aebcc` artifact is **identifiable** (release endpoint + deployment + package SHA-256) and **healthy at the core** for the checked public/anonymous surfaces.
- The candidate `8d2f45d1ae943505aaed407ab64c124d3466d9a2` is **QA-verified** on the evidence listed in `TEST_RESULTS.md`.
- The prior real-PostgreSQL/Preview controls (wallet concurrency, coupon final use, exam grading/timing, session hashing, rate-limit 429, private S3, SSO) remain valid unless a future change contradicts them.

## What is NOT certified

- Authenticated Production admin UI with an owner credential (not used).
- Real payment-provider acceptance (no approved sandbox credentials).
- Production load/soak/chaos (prohibited).
- Production DB schema/state as of today (no Production DB credential in this environment).
- Demo-account disposition (A-12).
- Production application of migration 0006 (UAT application is complete; Production is C-16).
- Parent self-registration safety while phone-only (C-15).
- 100% accessibility; Lighthouse accessibility was 96 with manual contrast review remaining.
- “100% secure” or “100% complete” — not claimed.

## Conditions to move to A

1. C-16: take a Production backup, apply 0006 with the reviewed runner, deploy the candidate and verify the new release identity/headers.
2. A-12: disable/rotate/revoke demo accounts and record evidence.
3. Keep parent/self-top-up flags closed until C-15/PSP acceptance is resolved.
4. Reconcile C-21 retained-UAT synthetic wallet test data under the documented policy.
5. Re-run 38/38 and the read-only smoke against the deployed candidate.

When 1–5 are green, a new certification can move to **A — PRODUCTION CORE VALIDATED**. Until then, the honest status is **B**, and the live `26aebcc` artifact remains **not closure-certified**.
