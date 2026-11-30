# Open Risks and Blockers

**Candidate:** `audit/closure-26aebcc` @ `8d2f45d1ae943505aaed407ab64c124d3466d9a2`  
**Deployed Production:** `26aebcc` (pre-closure)  
**Rule:** the candidate is not released and Production is not closure-certified until the release gates below are closed.

## 1. Release-blocking items

| ID | Severity | Item | Why it blocks | Required action |
|---|---|---|---|---|
| C-16 | High | Deployed `26aebcc` does not contain C-01/C-03/C-08 or migration 0006 | Live Production still runs pre-fix authorization/financial code; UAT has 0006 but Production does not | Take a Production backup, apply 0006 with the same reviewed runner, deploy `8d2f45d1ae943505aaed407ab64c124d3466d9a2` (or a reviewed descendant), verify release identity/headers |
| A-12 | High | Production demo-account disposition unverified | Public-history credentials may still be active | Owner inventory: disable/rotate/revoke sessions for any demo account; record evidence |

**UAT status:** Migration 0006 was applied to `dros-math-uat-db` on PostgreSQL 18.7 after a verified logical backup and schema-equivalence check. Journal 7/7, tables/indexes/FK/enum PASS. C-17 is closed for UAT; Production remains under C-16.

## 2. Conditional / design risks

| ID | Severity | Item | Current mitigation | Required action |
|---|---|---|---|---|
| C-15 | High if enabled | Parent registration uses guardian phone as the only credential | `PUBLIC_REGISTRATION_ENABLED=false` and `AUTO_PARENT_LINK_ENABLED=false` in Production | Add OTP/verification or admin approval before enabling either flag |
| A-23 | Medium | No self-service password reset | Admin-only recovery; no email provider | Decide product policy; add secure reset flow when delivery exists |
| A-24 (CSP) | Low/Medium | CSP `unsafe-inline` / `unsafe-eval` | React escaping, no user HTML, strict object/base/form directives | Nonce-based CSP project; remove `unsafe-eval` first |
| C-18 | Medium | Per-question exam timing vs end-of-exam submission | Server-enforced deadlines; no data loss | Product decision: incremental answer save, auto-submit per question, or total per-question budget |

## 3. Operational / low risks

| ID | Severity | Item | Current state | Action |
|---|---|---|---|---|
| A-25 | Low | No pagination on large admin lists | Bounded 8–500 rows; Production volumes small | Add cursor pagination before scale-up |
| A-26 | Low | Admin overview returns zeros on query failure | `safe()` fallback; no mutation | Add `degraded` flag/banner so operators do not trust false zeros |
| A-27 | Low | Manual invitation delivery has no email path | Admin displays one-time URL | Owner chooses delivery provider/policy; keep manual policy explicit |
| A-28 | Low | Register/top-up UI visible while APIs disabled | APIs fail closed with clear errors | Hide/disable forms when flags are off |
| C-21 | Medium | Retained-UAT wallet balance/ledger drift in 3 synthetic accounts | Root cause documented: direct opening-balance fixture insert on 2026-11-19, bypassing the ledger; no app flow; no data mutation | Reconcile or reset the affected UAT test accounts under the documented policy; do not use retained-UAT wallet totals as financial truth |
| C-22 | Medium | Stage 1A public evidence exposed raw UAT UUIDs and snapshot salt/HMAC ids | Sanitized in current package; historical exposure in commit `0116b8e` remains; no history rewrite | Owner decides whether history removal is required; current package scan PASS |
| C-23 | Medium | Preview `NEXT_PUBLIC_APP_URL`/CORS points to `feat/prod-hardening` alias, not canonical audit alias | No wildcard; no Production resource exposure; project env not changed | Correct branch-scoped Preview app URL, redeploy and re-smoke; do not change Production env |
| CSRF | Low | No dedicated CSRF token | `SameSite=Lax` session cookie; JSON POST | Add origin/CSRF check if cross-site embedding is ever allowed |
| Payment provider | Medium | Real provider acceptance not run | No approved test credentials | Owner-approved sandbox transaction before enabling card payments |

## 4. What is *not* a blocker

- The deployed core is healthy: public pages/APIs 200, protected APIs 401, unknown 404, HSTS/nosniff/CSP present.
- No Critical source defect remains unfixed on the candidate.
- No wallet overdraw, coupon overuse, exam race, session plaintext, PGlite fallback, TLS-off, shared Preview env or public S3 regression was found in the candidate.
- The backup TLS/consistent-snapshot defect (C-19) and the missing UAT journal (C-20) are fixed and verified on real UAT.
- The `200` + meta-refresh behavior on anonymous `/admin` and `/dashboard` is a redirect shell with no data, not an auth bypass.

## 5. Decision impact

The candidate meets the **PREVIEW VALIDATED — PENDING PRODUCTION OWNER ACTIONS** bar: source fixes/tests are green, Preview is READY and isolated, UAT migration/backup and real-PostgreSQL 38/38 evidence are real, and the remaining items are owner/release actions. It does **not** meet the A bar (`PRODUCTION CORE VALIDATED` as a closure) because C-16/A-12/C-21/C-23 are still open and the deployed release predates the fixes.
