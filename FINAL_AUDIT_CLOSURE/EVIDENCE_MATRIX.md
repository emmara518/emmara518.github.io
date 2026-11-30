# Evidence Matrix

Each claim in this closure package maps to one of: live Production read-only observation, real-PostgreSQL UAT, protected Preview, isolated PGlite integration, unit/static regression, or a recovered prior report. Evidence files are under `EVIDENCE/`.

| Finding / claim | Evidence | Evidence type | Result |
|---|---|---|---|
| Production release identity `26aebcc` | `EVIDENCE/production-baseline.txt`; `/api/health/version` body | Production read-only | PASS |
| Production deployment target/status | `EVIDENCE/vercel-deployment.txt`; `dpl_mehgAmxWsQvcpS7LmQ4hwDyRs9Kw` | Vercel read-only | PASS |
| Public pages/APIs healthy | `EVIDENCE/production-baseline.txt` (11 × 200) | Production read-only | PASS |
| Anonymous APIs reject | `/api/v1/me/dashboard` 401, `/api/v1/admin/users` 401 | Production read-only | PASS |
| Unknown route | 404 | Production read-only | PASS |
| Anonymous console shell has no data | `EVIDENCE/production-baseline.txt` (`NEXT_REDIRECT` marker, meta refresh, no-store) | Production read-only | PASS (200 shell) |
| HSTS/nosniff/CSP present | `EVIDENCE/production-baseline.txt` headers | Production read-only | PASS |
| CORS wildcard on deployed release | `Access-Control-Allow-Origin: *` in `EVIDENCE/production-baseline.txt` | Production read-only | OPEN on `26aebcc`; fixed on candidate |
| A-01 wallet overdraw | Real-PG competing purchases + `purchaseCourse` conditional debit | Real PostgreSQL UAT | PASS |
| A-02 PGlite fallback | Production refusal path; live external DB | Prior production probe + source | PASS |
| A-03 progress completion | 38/38 checks 11–13; sprint02 zero-watch test | Local UAT + PGlite | PASS |
| A-04 exam attempt race | `lockExam`; real-PG concurrent submission; sprint02 13/13 | Real PG + PGlite | PASS |
| A-05 exam timing | `exam-timing` unit tests; expired-attempt integration; 38/38 checks 15–20 | Unit + PGlite + UAT | PASS |
| A-06 manual enrollment | Course lock + UUID invoice; real-PG concurrent enrollment | Real PostgreSQL UAT | PASS |
| A-07 coupon race | Conditional reserve; real-PG final-redemption | Real PostgreSQL UAT | PASS |
| A-08 session hashing | Hash storage, legacy upgrade, migration 0005 | Unit + PGlite | PASS |
| A-09 rate-limit fail closed | `rate-limit` tests; Preview real 429 | Unit + Preview | PASS |
| A-10 Preview/Prod isolation | Sprint 04 infrastructure report; `sameHost=false` | Prior UAT report | PASS |
| A-11 Preview protection | SSO 302 + Preview 38/38 | Prior UAT report | PASS |
| A-12 demo accounts | No Production DB credential; read-only MCP `ENOTFOUND` | None this session | OPEN |
| A-13 provenance | Release endpoint + deployment + `EVIDENCE/package-sha256.txt` (`32CD2B…0B4F`) | Production read-only + checksum | PASS (identity/artifact) |
| A-14 real-PG migrations | 0000–0005 applied to Neon UAT; 10/10 regression | Prior UAT report | PASS |
| A-15 TLS verification | `rejectUnauthorized:true`; Neon UAT connection | Source + prior UAT | PASS |
| A-16 private S3 | Preview upload 201 / signed 302 / unsigned 403 | Prior Preview evidence | PASS |
| A-17 startup DDL | Production skip path; startup probe | Source + prior production | PASS |
| A-18 assistant schema | Migration 0006 + schema + init-sql | `EVIDENCE/migration-0006-pglite.txt` | PASS |
| A-19 duplicate FK | Migration reconciliation; FK count = 1 | `EVIDENCE/migration-0006-pglite.txt` | PASS |
| A-20 invitation uniqueness | Partial unique index; duplicate insert 23505 test | PGlite integration | PASS |
| A-21 rate limits | Static tests; `RATE_LIMITS` buckets | Unit/static | PASS |
| A-22 like inflation | Repeated-like integration test (1, then 1) | PGlite integration | PASS |
| A-23 password reset | No reset route | Source review | OPEN |
| A-24 (CORS) | `next.config.ts` origin-only CORS | Static | PASS on candidate |
| A-24 (CSP) | `next.config.ts` CSP | Static + Production header | ACCEPTED RISK |
| A-25 pagination | Bounded list limits | Source review | ACCEPTED RISK |
| A-26 admin overview zeros | `getAdminOverview` catch | Source review | OPEN |
| A-27 invitation delivery | Admin displays URL once; no email provider | Source review | OPEN |
| A-28 disabled UI | API flags fail closed; UI still visible | Source review | OPEN |
| A-29 SW shell cache | `public/sw.js` network-only HTML | Static | PASS |
| A-30 default DB credential | `drizzle.config.ts` env-only; JSON deleted | Static | PASS |
| C-01 assistant content bypass | `hasStaffPermission` + 4 unit tests + static route tests | Unit/static | PASS |
| C-02 prerequisite score | Prerequisite exam query + integration test | PGlite integration | PASS |
| C-03 community authorization | `canAccessGroup` on feed/list/media + status filter | Static + service review | PASS |
| C-04 like dedupe | Unique row + integration test | PGlite integration | PASS |
| C-05 assignment integrity | `ALREADY_GRADED`, `ASSIGNMENT_CLOSED`, score guard | Static | PASS |
| C-06 subscription repurchase | Course lock + reactivation integration test | PGlite integration | PASS |
| C-07 parent flag | `PARENT_LINK_DISABLED` + static/flag tests | Unit/static | PASS |
| C-08 wallet stale read | Conditional UPDATE + concurrent debit test | PGlite integration | PASS |
| C-09 manual payment row | `provider=manual` insert | Static | PASS |
| C-10 schema drift | Migration 0006 + journal test | PGlite + static | PASS |
| C-11 rate limits | New buckets + route assertions | Static | PASS |
| C-14 rejection transaction | `db.transaction` in reject | Static | PASS |
| C-15 parent phone-only | Registration design review; flags off | Source review | OPEN |
| C-16 candidate not deployed | Release endpoint still `26aebcc` | Production read-only | OPEN |
| C-17 0006 real-PG | `EVIDENCE/uat-migration-0006-postgres.txt`, `EVIDENCE/uat-post-migration-validation.txt` | Real PostgreSQL 18.7 UAT | PASS |
| C-18 per-question UX | `exam-room.tsx` submits all answers at end; service checks individual deadlines | Source review | OPEN |
| C-19 backup TLS/snapshot | `EVIDENCE/backup-integrity.txt`; `tests/unit/backup-safety.test.ts`; `EVIDENCE/uat-backup-count-compare.txt` | Real UAT + unit | PASS |
| C-20 UAT journal baseline | `EVIDENCE/uat-migration-preflight.txt`, `EVIDENCE/uat-schema-compare.txt`, `EVIDENCE/uat-migration-0006-postgres.txt` | Real UAT + schema compare | PASS |
| C-21 UAT wallet drift | `EVIDENCE/uat-financial-reconciliation.txt`, `EVIDENCE/uat-c21-root-cause.txt` | Real UAT read-only | OPEN (UAT data) |
| C-22 public evidence exposure | `EVIDENCE/public-evidence-scan.txt` | Repo scan + sanitization | PASS (historical exposure documented) |
| C-23 Preview CORS/app URL | `EVIDENCE/preview-security-headers.txt`, `EVIDENCE/preview-data-isolation.txt` | Preview deployment | OPEN (branch-scoped config) |
| Real PostgreSQL 38/38 | `EVIDENCE/uat-postgres-38-final.txt` | Disposable Neon UAT, PG 18.7 | 38/38 PASS |
| Clean financial reconciliation | `EVIDENCE/uat-postgres-financial-reconciliation.txt` | Disposable PG, counts only | All zero rows |
| Disposable migration/seed | `EVIDENCE/disposable-pg-migration.txt`, `EVIDENCE/disposable-pg-identity.txt` | Real PostgreSQL | PASS |
| TLS integration | `EVIDENCE/postgres-tls-validation.txt` | Installed `pg`, TLSv1.3 | PASS |
| Disposable cleanup | `EVIDENCE/disposable-db-cleanup.txt` | UAT admin | PASS, 0 remaining |
| Unit suite | `EVIDENCE/unit-369.txt` | Vitest | 369/369 |
| Local UAT | `EVIDENCE/uat-38-final.txt` | Local PGlite | 38/38 |
| Build | `EVIDENCE/build.txt` | Next build | PASS |
| Lint | `EVIDENCE/lint.txt` | ESLint | 0 errors |
| Migration 0006 | `EVIDENCE/migration-0006-pglite.txt` | PGlite | PASS |
| Git baseline | `EVIDENCE/git-baseline.txt` | Git | PASS |

## Recovered prior evidence locations

- `D:\DROS-MATH-AUDIT-87facee\FINDINGS-REGISTER.md` — original A-01…A-30.
- `D:\DROS-MATH-SPRINT02-39f51b9\UPDATED-FINDINGS-REGISTER.md` — Sprint 02 remediation + N-01…N-08.
- `D:\DROS-MATH-SPRINT03-827045c\UPDATED-FINDINGS-REGISTER.md` — Sprint 03 remediation + N-09…N-16.
- `D:\DROS-MATH-SPRINT04-017ed69\SPRINT04-INFRASTRUCTURE-REPORT.md` — real UAT/Preview/S3/Redis; resolves N-10/N-11/N-13.
- `D:\DROS-MATH-SPRINT04-017ed69\REAL-POSTGRESQL-REGRESSION.md` — real-PG 10/10; resolves N-12 data-access need (not the MCP profile itself).
- `D:\DROS-MATH-PRODUCTION-CERTIFICATION-26aebcc\PRODUCTION-CERTIFICATION-REPORT.md` — `26aebcc` baseline.
- `D:\DROS-MATH-AUDIT-87facee\source-staging\docs\UAT-READINESS-REPORT.md` — H-26/H-27/H-28 UAT labels (not authoritative findings).
- `D:\DROS-MATH-SPRINT04-017ed69\UPDATED-PRODUCTION-BLOCKERS.md` — remaining infra blockers.

## N-series reconciliation (N-01…N-16)

| ID | Current status | Evidence |
|---|---|---|
| N-01 | FIXED & VERIFIED | Local fonts; build PASS |
| N-02 | FIXED & VERIFIED | Executor threading; sprint02 integration |
| N-03 | FIXED & VERIFIED | Fail-closed 503; rate-limit tests |
| N-04 | FIXED & VERIFIED | Transaction + payment row (C-09) |
| N-05 | FIXED & VERIFIED | Exact wallet adjustment; C-08 further guard |
| N-06 | FIXED & VERIFIED | Updated balance returned |
| N-07 | FIXED & VERIFIED | init-sql + migration 0004 |
| N-08 | FIXED & VERIFIED | Legacy hash upgrade; integration test |
| N-09 | FIXED & VERIFIED | Journal parity test |
| N-10 | FIXED & VERIFIED | Sprint 04 Preview-only scopes |
| N-11 | FIXED & VERIFIED | Sprint 04 protected Preview |
| N-12 | OPEN | MCP profile still `ENOTFOUND`; tooling only |
| N-13 | FIXED & VERIFIED | Preview S3 private; public URL absent |
| N-14 | FIXED & VERIFIED | TTL 30 + bounded override |
| N-15 | FIXED & VERIFIED | Flags false/default closed |
| N-16 | FIXED & VERIFIED | Branch published to origin |

## Stage 1A UAT evidence

- `EVIDENCE/backup-integrity.txt` — fixed backup, `REPEATABLE READ READ ONLY`, checksum, 37-table count consistency.
- `EVIDENCE/uat-migration-preflight.txt` — PostgreSQL 18.7, UAT identity, missing journal (pre-state), invitation counts.
- `EVIDENCE/uat-schema-compare.txt` — existing UAT vs full migration canary; only the two 0006 tables missing.
- `EVIDENCE/uat-migration-0006-postgres.txt` — 0000–0005 journal baseline + 0006 applied by Drizzle; journal 7/7; schema/index/FK/enum PASS.
- `EVIDENCE/uat-canary-0006-postgres.txt` — clean canary full chain + synthetic cleanup scenarios PASS.
- `EVIDENCE/uat-post-migration-validation.txt` — post-state, unique index, one FK, duplicate-live-groups 0.
- `EVIDENCE/uat-financial-reconciliation.txt` — 5/6 checks PASS; C-21 UAT wallet drift.
- `EVIDENCE/uat-backup-count-compare.txt` — backup table counts match UAT.
- `EVIDENCE/public-evidence-scan.txt` — public evidence secret/identifier scan.
- `EVIDENCE/uat-c21-root-cause.txt` — sanitized C-21 provenance/root cause.
- `EVIDENCE/disposable-pg-identity.txt` — disposable PG identity vs Production.
- `EVIDENCE/disposable-pg-migration.txt` — 0000–0006 + seed on disposable PG.
- `EVIDENCE/uat-postgres-38-final.txt` — full 38/38 on disposable PG.
- `EVIDENCE/uat-postgres-financial-reconciliation.txt` — all financial invariants zero on disposable PG.
- `EVIDENCE/postgres-tls-validation.txt` — `pg` TLS integration (TLSv1.3).
- `EVIDENCE/disposable-db-cleanup.txt` — disposable DB dropped, 0 remaining.
- `EVIDENCE/candidate-git-identity.txt` — canonical full SHA and ancestry.
- `EVIDENCE/candidate-runtime-diff.txt` — runtime diff and post-27f0b72 freeze.
- `EVIDENCE/vercel-preview-deployment.txt` — Preview deployment ID/target/status.
- `EVIDENCE/preview-build-logs.txt` — Preview build logs.
- `EVIDENCE/preview-release-identity.txt` — `8d2f45d` / preview.
- `EVIDENCE/preview-security-headers.txt` — headers, SSO, CORS/C-23.
- `EVIDENCE/preview-auth-smoke.txt` — public/auth smoke.
- `EVIDENCE/preview-anonymous-shell.txt` — no data in anonymous shells.
- `EVIDENCE/preview-data-isolation.txt` — Preview vs Production identity.
- `EVIDENCE/preview-feature-flags.txt` — flags all false.
