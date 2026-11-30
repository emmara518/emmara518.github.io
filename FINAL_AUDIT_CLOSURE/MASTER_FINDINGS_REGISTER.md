# Master Findings Register

**Base release:** `26aebcc`  
**Candidate:** `audit/closure-26aebcc` @ `8d2f45d1ae943505aaed407ab64c124d3466d9a2`  
**Status vocabulary:** `FIXED & VERIFIED` · `OPEN` · `ACCEPTED RISK` · `NOT APPLICABLE` · `NOT VERIFIED`  
**Rule:** each finding has exactly one final status. “Verified” means the fix and its regression evidence exist on the candidate; it does **not** mean the fix is deployed.  
**Provenance:** A-series and N-series identifiers are copied from the recovered source registers; C-series identifiers are new closure findings, explicitly labeled as such. No prior identifier was renamed or dropped. H-26/H-27/H-28 are UAT check labels, not authoritative findings.

## Part 1 — Recovered A-series (A-01…A-30)

| ID | Sev | Area | Finding | Final status | Evidence / remaining action |
|---|---|---|---|---|---|
| A-01 | P0 | Finance | Wallet purchase could overdraw under concurrency | **FIXED & VERIFIED** | Conditional debit `balance >= total` + transaction; real-PostgreSQL competing-purchase test PASS at `017ed69`; current integration test. |
| A-02 | P0 | DB | Production silently fell back to PGlite | **FIXED & VERIFIED** | Production refuses embedded fallback; production probe 503 without DB; live `26aebcc` healthy with external DB. |
| A-03 | P1 | Learning | Client could set `completed:true` without watching | **FIXED & VERIFIED** | Server derives completion from watched seconds/duration; zero-watch, negative and excessive tests PASS. |
| A-04 | P1 | Exams | Attempt cap race / duplicate attempts | **FIXED & VERIFIED** | `lockExam` + transaction + submittedAt guard; real-PG concurrent submission and current 13-test integration PASS. |
| A-05 | P1 | Exams | Duration/per-question limits not server-enforced | **FIXED & VERIFIED** | Server-owned start/expiry, 5s grace, question deadlines, expired-attempt tests PASS. Product UX caveat is C-18. |
| A-06 | P1 | Finance | Manual enrollment non-transactional; invoice collision | **FIXED & VERIFIED** | Single transaction, course row lock, UUID invoice number; real-PG concurrent enrollment PASS. Payment row added under C-09. |
| A-07 | P1 | Finance | Coupon overuse race | **FIXED & VERIFIED** | Atomic conditional `usedCount` increment; real-PG final-redemption test PASS; current test. |
| A-08 | P1 | Auth | Session tokens stored plaintext | **FIXED & VERIFIED** | SHA-256 token storage + legacy upgrade bridge + migration 0005; tests PASS. |
| A-09 | P1 | Rate limit | Rate limiter failed open | **FIXED & VERIFIED** | Bounded fail-closed backend path; 503 on backend failure; Preview real 429 accepted. |
| A-10 | P1 | Infra | Preview/Production env scopes shared | **FIXED & VERIFIED** | Sprint 04: Preview-only Neon/Redis/S3/app URL; Production values removed; `sameHost=false`. |
| A-11 | P1 | Infra | No protected Preview / end-to-end protection test | **FIXED & VERIFIED** | Preview deployment READY, SSO challenge 302 unauthenticated, 38/38 with bypass for test traffic. |
| A-12 | P1 | Security | Public-history demo credentials not dispositioned | **OPEN** | Owner must inventory/disable/rotate/revoke. No Production DB credential was available in this environment; read-only MCP profile failed `ENOTFOUND`. |
| A-13 | P1 | Infra | Production provenance dirty/unreproducible | **FIXED & VERIFIED** | `26aebcc` release endpoint, production deployment `dpl_mehg…` READY, source package SHA-256 `32CD2B…0B4F` matches `SHA256SUMS.txt`. Vercel CLI JSON does not expose `gitDirty`; the release identity/artifact is verified, the old `f4ba929` history is not reused. |
| A-14 | P1 | DB | Migration tested only on PGlite | **FIXED & VERIFIED** | Real Neon UAT applied 0000–0005; 32 tables/245 columns/79 indexes/52 FKs; 10/10 regression PASS. 0006 real-PG application is C-17 (now fixed). |
| A-15 | P1 | DB | TLS certificate verification disabled | **FIXED & VERIFIED** | `rejectUnauthorized:true` for non-local DB; real Neon UAT connection succeeded. |
| A-16 | P1 | Storage | Private storage absent/shared; legacy public URL | **FIXED & VERIFIED** | Private UAT S3, OIDC, signed URLs; upload 201 / signed 302 / unsigned 403; `S3_PUBLIC_URL` absent from Preview. |
| A-17 | P2 | DB | Startup executed schema DDL | **FIXED & VERIFIED** | Production skips `SCHEMA_SQL`; dev/test bootstrap only; startup probe verified. |
| A-18 | P2 | DB | Assistant schema lazy / absent from migrations | **FIXED & VERIFIED** | Canonical `assistant_permissions` in schema, init-sql and migration 0006; lazy bootstrap retained as fallback; PGlite migration test. |
| A-19 | P2 | DB | Invitation migration could add duplicate FK | **FIXED & VERIFIED** | init-sql now uses the named FK; migration 0006 reconciles duplicates; PGlite test shows exactly one `created_by` FK. |
| A-20 | P2 | Invitations | Pending-invitation duplicate check race | **FIXED & VERIFIED** | Partial unique index on live email + expired-row revocation + 23505→409; direct duplicate insert test PASS. |
| A-21 | P2 | Abuse | State-changing routes lacked rate limits | **FIXED & VERIFIED** | Added upload/post/like/top-up buckets; progress/view/exam already covered; tests PASS. |
| A-22 | P2 | Abuse | Like count incremented repeatedly by one user | **FIXED & VERIFIED** | `community_post_likes` unique row + transactional counter; repeated-like integration test returns 1. |
| A-23 | P2 | Auth | No self-service password reset | **OPEN** | Admin-only recovery remains. Needs product decision + email/OTP delivery. |
| A-24 | P2 | Security | Broad CSP/CORS: API wildcard `*` and `unsafe-inline`/`unsafe-eval` | **ACCEPTED RISK** | CORS part fixed on candidate (origin-only; live `26aebcc` still `*`). CSP still requires inline scripts for Next hydration; `unsafe-eval` remains. Mitigations: React escaping, no user HTML, `object-src 'none'`, `base-uri 'self'`. Revisit with nonce-based CSP. |
| A-25 | P2 | Ops | No pagination on large admin lists | **ACCEPTED RISK** | Bounded limits (8–500) and small Production volumes (6 users/6 courses/3 exams). Must add pagination before large-scale growth. |
| A-26 | P2 | Ops | Admin overview swallows errors and returns zero stats | **OPEN** | `safe()` fallback still shows zeros on query failure. Operational/UX risk only; no financial mutation. |
| A-27 | P2 | Invitations | Manual setup-link delivery has no email path | **OPEN** | Admin displays URL once; owner must choose delivery policy/provider. Manual policy is explicit, not silently broken. |
| A-28 | P3 | UI | Register/top-up UI visible while APIs disabled | **OPEN** | APIs are fail-closed; UI confusion remains. Low priority. |
| A-29 | P3 | PWA | Service worker cached root HTML shell | **FIXED & VERIFIED** | HTML is network-only; only immutable static assets cached; static test. |
| A-30 | P3 | Config | Drizzle config contained local placeholder credential | **FIXED & VERIFIED** | `drizzle.config.json` removed; `drizzle.config.ts` reads `DATABASE_URL` only; static test. |

## Part 2 — New closure findings (C-series)

C-12 (CORS) and C-13 (service-worker cache) were merged into A-24 and A-29 to avoid duplicate findings; C-14 and C-19…C-22 are retained for traceability.

| ID | Sev | Area | Finding | Final status | Evidence / remaining action |
|---|---|---|---|---|---|
| C-01 | High | AuthZ | `isAdminRole` (console shell) was used as content authorization; a zero-grant assistant could read any course file, community group/media and assignment list | **FIXED & VERIFIED** | `hasStaffPermission` helper: admin/teacher trusted; assistant needs the exact granular grant. Unit tests + static route tests. |
| C-02 | Medium | Exams | Prerequisite gate used the target exam’s passing score | **FIXED & VERIFIED** | Loads prerequisite `passingScore`; integration test: 50% clears prereq 50 while target is 100. |
| C-03 | High | Community | Group id acted as a filter, not an authorization boundary; custom-group posts and pending/rejected posts could leak; reply media ignored group scope | **FIXED & VERIFIED** | `canAccessGroup` on feed/list/media; approved-or-own status filter; static tests. |
| C-04 | Medium | Community | Repeated likes inflated engagement | **FIXED & VERIFIED** | Unique like row + `onConflictDoNothing`; integration test. |
| C-05 | Medium | Assignments | Resubmission erased a grade; due date not enforced | **FIXED & VERIFIED** | `ALREADY_GRADED` + `ASSIGNMENT_CLOSED`; course must be published; static tests. |
| C-06 | Medium | Billing | Cancelled subscription could not be repurchased; purchase/redemption needed serialization | **FIXED & VERIFIED** | Course row lock + reactivation of the single unique subscription row; integration test; real-PG concurrency evidence. |
| C-07 | Medium | Parent | Parent self-registration ignored `AUTO_PARENT_LINK_ENABLED` | **FIXED & VERIFIED** | Requires both `PUBLIC_REGISTRATION_ENABLED` and `AUTO_PARENT_LINK_ENABLED`; `PARENT_LINK_DISABLED`; static/flag tests. |
| C-08 | High | Finance | Admin wallet debit checked a balance read before the row lock; concurrent debits could overdraw | **FIXED & VERIFIED** | Conditional `balance + amount >= 0` in the UPDATE; concurrent conditional-debit test ends at 200, never negative. |
| C-09 | Low/Medium | Finance | Manual enrollment created order/invoice/subscription but no payment row | **FIXED & VERIFIED** | Inserts `provider=manual`, `status=succeeded`, invoice reference; static test. |
| C-10 | Medium | DB | Assistant schema, invitation uniqueness and duplicate FK were outside canonical migrations | **FIXED & VERIFIED** | Migration 0006 + schema + init-sql; PGlite migration evidence. Real-PG application is C-17. |
| C-11 | Low | Abuse | Payment proof, post, like and top-up mutations had no dedicated limiter | **FIXED & VERIFIED** | New `upload`/`post`/`like` buckets and top-up API limiter; static tests. |
| C-14 | Low | Payments | Payment-request rejection updated the request and notification outside one transaction | **FIXED & VERIFIED** | Rejection now uses a single transaction; static test. |
| C-15 | High (conditional) | Parent | Guardian phone is the only parent credential; knowing it can link to a child | **OPEN** | Both parent flags are fail-closed (production disabled). Owner must add OTP/verification before enabling parent self-registration. |
| C-16 | High | Release | Deployed `26aebcc` does not contain C-01/C-03/C-08 or migration 0006 | **OPEN** | Release blocker. UAT 0006 is complete; Production backup + 0006 + deploy still required. Deploy `8d2f45d1ae943505aaed407ab64c124d3466d9a2` (or a reviewed descendant) only after owner actions. |
| C-17 | Medium | DB | Migration 0006 had not been applied to real PostgreSQL UAT/Production | **FIXED & VERIFIED** | Applied to the existing isolated UAT (PostgreSQL 18.7) through the Drizzle runner; journal 7/7, tables/indexes/FK/enum PASS. Production migration remains under C-16. |
| C-18 | Medium | Exams | UI submits all answers at the end; per-question deadlines can reject an answer that was selected earlier but submitted after its individual deadline | **OPEN** | Product decision: auto-submit per question, add incremental answer storage, or use a total per-question budget. Current behavior is secure but can fail a legitimate attempt. |
| C-19 | High | Backup | Backup/restore disabled TLS certificate validation (`rejectUnauthorized:false`); backup had no consistent transaction or guaranteed rollback; restore had no explicit confirmation | **FIXED & VERIFIED** | TLS always verified; `sslmode=require` normalized to explicit `verify-full`; provider CA supported; backup runs in one `REPEATABLE READ READ ONLY` transaction with `ROLLBACK`; restore requires `--confirm` + `RESTORE_CONFIRM=YES`. 12 backup-safety tests; real UAT backup checksum + 37-table counts; installed `pg` client reports TLSv1.3. See `EVIDENCE/postgres-tls-validation.txt`. |
| C-20 | Medium | DB | Existing UAT had no Drizzle migration journal; running the runner would replay the non-idempotent 0000 migration | **FIXED & VERIFIED** | Independent schema comparison showed only the two 0006 tables missing; journal baseline 0000–0005 recorded with exact hashes/timestamps, then 0006 applied by `migrate()`. Evidence: `uat-migration-preflight.txt`, `uat-schema-compare.txt`, `uat-migration-0006-postgres.txt`, `uat-post-migration-validation.txt`. |
| C-21 | Medium | Finance | UAT reconciliation found 3 wallet accounts whose balance does not equal the ledger sum (missing opening ledger rows) | **OPEN** | Root cause understood: direct opening-balance insert at fixture creation on 2026-11-19, bypassing `wallet_transactions`; accounts are synthetic-test-domain with no phone/guardian/session/audit. No app flow creates this state. Retained UAT is not mutated; clean disposable DB validates the code path. See `EVIDENCE/uat-c21-root-cause.txt`. |
| C-22 | Medium | Evidence | Public Stage 1A evidence exposed 3 raw UAT user UUIDs; the invitation snapshot also carried invitation ids, email HMACs and a per-run salt | **FIXED & VERIFIED** | Raw UUIDs replaced by `UAT-ACCOUNT-01..03`; canary emails by `CANARY-GROUP-*`; snapshot stripped of ids/HMAC/salt. Public scan PASS (no high-risk credentials). Historical exposure remains in commit `0116b8e`; no history rewrite or force-push. See `EVIDENCE/public-evidence-scan.txt`. |
| C-23 | Medium | Preview config | Preview `NEXT_PUBLIC_APP_URL` is empty in the env pull, while the built Preview returns `Access-Control-Allow-Origin` for the `feat/prod-hardening` branch alias instead of the canonical audit branch alias; invitation setup URL generation is therefore misconfigured | **OPEN** | No wildcard and no Production resource exposure, but CORS/setup URL do not match the intended audit Preview origin. Project-wide env was not changed without owner review. See `EVIDENCE/preview-data-isolation.txt` and `EVIDENCE/preview-security-headers.txt`. |

## Part 3 — Recovered N-series (N-01…N-16)

Source registers: `D:\DROS-MATH-SPRINT02-39f51b9\UPDATED-FINDINGS-REGISTER.md` (N-01…N-08) and `D:\DROS-MATH-SPRINT03-827045c\UPDATED-FINDINGS-REGISTER.md` (N-09…N-16). These IDs are preserved exactly; the status column is the **current closure status**, not a copy of the older sprint status.

| ID | Area | Finding | Prior status (source) | Final status | Evidence / remaining action |
|---|---|---|---|---|---|
| N-01 | Build | External Google Fonts broke the build | FIXED AND TESTED | **FIXED & VERIFIED** | Local OFL fonts; `npm run build` PASS. |
| N-02 | Exams | Exam service ignored the transaction executor | FIXED AND TESTED | **FIXED & VERIFIED** | `loadExamRoom` / start / submit use the supplied executor; sprint02 integration PASS. |
| N-03 | Rate limit | Backend error returned `allowed:true` | FIXED | **FIXED & VERIFIED** | Fail-closed 503 path; rate-limit tests PASS. |
| N-04 | Finance | Manual enrollment could orphan order/invoice | FIXED BUT NOT VERIFIED | **FIXED & VERIFIED** | Single transaction + real-PG concurrent enrollment PASS; payment row added (C-09). |
| N-05 | Finance | Admin wallet clamp desynchronized the ledger | FIXED AND TESTED | **FIXED & VERIFIED** | Exact transactional adjustment; C-08 later closed a separate stale-read race. |
| N-06 | Finance | Top-up returned a stale balance | FIXED | **FIXED & VERIFIED** | Returns the DB-updated balance; current code review. |
| N-07 | DB | `SCHEMA_SQL` exam drift | FIXED | **FIXED & VERIFIED** | init-sql + migration 0004 reconciliation; migration journal tests. |
| N-08 | Auth | Legacy sessions invalid after token hashing | FIXED AND TESTED | **FIXED & VERIFIED** | First-use hash upgrade bridge; integration test PASS. |
| N-09 | DB | Migration journal omitted `0002_student_invitations` | FIXED AND TESTED | **FIXED & VERIFIED** | Journal contains 0002; `migration-journal.test.ts` PASS. |
| N-10 | Infra | Preview resources shared Production scopes | BLOCKED | **FIXED & VERIFIED** | Sprint 04 Preview-only Neon/Redis/S3/app URL; Production values removed. |
| N-11 | Infra | No Preview deployment existed | BLOCKED | **FIXED & VERIFIED** | Sprint 04 protected Preview deployment + SSO; 38/38 with bypass. |
| N-12 | Tooling | PostgreSQL MCP profile cannot connect | BLOCKED — ENOTFOUND | **OPEN** | Current read-only MCP profile still fails `ENOTFOUND` (2026-11-29). Sprint 04 accessed real UAT via direct credentials; this is a tooling gap, not a Production data defect. |
| N-13 | Storage | `S3_PUBLIC_URL` still present | FAIL | **FIXED & VERIFIED** | Absent from Preview per Sprint 04; private S3 upload/signed/unsigned tests PASS. Production env was not re-inspected. |
| N-14 | Config | Invitation TTL env absent from Vercel | FAIL for explicit config | **FIXED & VERIFIED** | Sprint 04 records TTL 30; code default 30 with bounded 1–1440 minute override. |
| N-15 | Config | Feature flags absent from Vercel | NOT VERIFIED | **FIXED & VERIFIED** | Sprint 04 records registration/auto-link/self-top-up false; code defaults closed for any non-`"true"` value. |
| N-16 | Git | Remote feature branch absent | PASS for no-push boundary | **FIXED & VERIFIED** | `audit/closure-26aebcc` is now published on `origin` at the verified commit; see `FINAL_HANDOVER_INTEGRITY.md`. |

### Non-finding UAT labels (H-26 / H-27 / H-28)

The source `docs/UAT-READINESS-REPORT.md` explicitly states that no separate authoritative H-26/H-27/H-28 finding document exists; they are UAT check labels. They are listed here for completeness and are **not** counted as findings:

| Label | Check | Disposition |
|---|---|---|
| H-26 | Exam/community group pages load without crashes | PASS in prior UAT |
| H-27 | Bulk-question entry includes a required course selector | PASS in prior UAT |
| H-28 | Payment-channel read is Super Admin-only (teacher 403, admin 200) | PASS in prior UAT and current RBAC review |

## Part 4 — UAT reconstruction

The exact owner-supplied `UAT-xxx` identifiers are **not present** in the repository, prior audit folders, or the recovered registers. A recursive `D:\` search over `*.md/*.txt/*.json/*.csv` (excluding `node_modules/.next/.git`) for the named identifiers returned no matches — see `EVIDENCE/uat-id-search.txt`. No UAT item was dropped: the scope was reconstructed by domain and mapped to the preserved A/C/N findings.

**Original UAT register:** NOT AVAILABLE (exact IDs absent from all searched sources).  
**Reconstructed register:** scope-complete by domain; it does not claim the original IDs, and its domain labels are not presented as owner-issued identifiers.

| Reconstructed UAT domain | Scope | Mapped findings | Evidence |
|---|---|---|---|
| UAT-AUTH | Login/logout/me/session invalidation, registration flags, rate limits | A-08, A-09, A-23, A-28 | 38/38 smoke checks 4–7, 21–22, 32–33 |
| UAT-PARENT | Parent registration/link, children, child progress ownership | C-07, C-15 | 38/38 checks 27–29; service review |
| UAT-STUDENT | Dashboard, wallet, learning room, progress integrity | A-03, A-21 | 38/38 checks 8–14 |
| UAT-INVITE | Invitation create/setup/replay, pending uniqueness | A-20, A-27 | 38/38 checks 34–38; duplicate-index test |
| UAT-PAY | Wallet purchase, coupons, manual enrollment, payment requests, admin adjustments | A-01, A-06, A-07, C-06, C-08, C-09, C-14 | Real-PG tests, integration tests, static reviews |
| UAT-EXAM | Attempt clock, grading, answer secrecy, prerequisites, timing | A-04, A-05, C-02, C-18 | 38/38 checks 15–20; integration tests |
| UAT-COMM | Posts, groups, moderation, likes, reply media | A-22, C-03, C-04 | Repeated-like integration test; group/status static tests |
| UAT-FILES | Upload MIME/size, private S3, signed URL, free preview | A-16 | Preview S3 201/302/403; storage tests |
| UAT-RBAC | Teacher/assistant/admin gates, object scope | C-01 | 90 RBAC tests, 31 admin-permission tests, content-access tests |
| UAT-INFRA | PGlite fallback, TLS, migrations, Preview isolation, Redis | A-02, A-10, A-11, A-14, A-15, A-17, A-18, A-19, A-20, C-10, C-17 | Sprint 04 reports; migration journal/tests |
| UAT-OPS | Admin overview, pagination, disabled UI, PWA, config hygiene | A-25, A-26, A-28, A-29, A-30 | Static reviews; accepted/open as listed |

## Summary counts

| Status | Count |
|---|---:|
| FIXED & VERIFIED | 54 |
| OPEN | 11 |
| ACCEPTED RISK | 2 |
| NOT VERIFIED | 0 |
| NOT APPLICABLE | 0 |
| **Total register entries** | **67** |

The count includes 30 A-series + 16 N-series + 21 C-series; H-26/H-27/H-28 are UAT labels, not findings. A-24 is one finding with a fixed CORS part and an accepted CSP residual. The open items are the only remaining release gates. No Critical/High confirmed implementation defect remains unfixed on the candidate; C-15 is a design risk, C-16 is a deployment gap, C-21 is retained-UAT data hygiene, C-23 is a Preview environment configuration gap, and N-12 is a tooling gap. C-22 is closed for the current package but its historical exposure is documented.
