# Release Diff Review

**Candidate:** `8d2f45d1ae943505aaed407ab64c124d3466d9a2`  
**Baseline:** `26aebcc687dedf1bd1d7deb68b106fd96a2683a3`  
**Method:** `git diff --name-status 26aebcc..8d2f45d`; runtime diff separately confirmed empty after the tested `27f0b72`.

## 1. Runtime changes (24 files, +509/−128)

| Area | Files | Review |
|---|---|---|
| Authorization / assistant permissions | `src/lib/content-access.ts`, `src/lib/services/community.service.ts`, `src/lib/services/assignments.service.ts`, `src/app/api/v1/files/[id]/route.ts`, `src/app/api/v1/community/replies/[id]/media/route.ts` | Assistant no longer inherits content access from the console shell; admin/teacher trusted; exact granular grant required. PASS. |
| Community group/moderation | `src/lib/services/community.service.ts`, `src/app/api/v1/courses/[slug]/posts/route.ts`, `src/app/api/v1/posts/[id]/like/route.ts` | Group id is an authorization boundary; approved/own filter; one like per user; group media scoped. PASS. |
| Wallet / billing | `src/lib/services/billing.service.ts`, `src/app/api/v1/admin/users/[id]/wallet/route.ts`, `src/app/api/v1/admin/billing/manual-enroll/route.ts`, `src/app/api/v1/me/wallet/topup/route.ts` | Conditional non-negative debit; course lock; subscription reactivation; manual payment row; top-up flag + limiter. PASS. |
| Parent registration | `src/app/api/v1/auth/register-parent/route.ts`, `src/lib/services/parent.service.ts` | Requires both fail-closed flags; phone trimmed. PASS. |
| Assignments | `src/lib/services/assignments.service.ts` | Due-date and already-graded lock; score validation. PASS. |
| Exams | `src/lib/services/exams.service.ts` | Prerequisite uses the prerequisite exam's passing score. PASS. |
| Payment requests | `src/lib/services/payment-requests.service.ts` | Reject path transactional; issue remains pending-only. PASS. |
| Invitations | `src/lib/student-invitations.ts`, `src/db/schema.ts`, `src/db/init-sql.ts` | Partial unique index; valid-first cleanup ordering; 23505→409; canonical assistant/like schema. PASS. |
| Abuse / headers | `src/lib/http.ts`, `next.config.ts`, `public/sw.js` | Upload/post/like buckets; origin-only CORS; no HTML shell caching. PASS. |
| Database schema | `src/db/schema.ts`, `src/db/init-sql.ts` | Assistant table, like table, invitation index; additive and idempotent. PASS. |
| Migration | `drizzle/0006_closure_integrity.sql`, `drizzle/meta/_journal.json` | 0006 canonical; valid-first dedupe; one SET NULL FK; journal entry. PASS. |

`src/db/index.ts` (DB initialization/PGlite fallback) is **unchanged** from `26aebcc`; no new production fallback was introduced.

## 2. Migration changes

- `drizzle/0006_closure_integrity.sql` — added.
- `drizzle/meta/_journal.json` — entry `0006_closure_integrity` at `when=1795000000000`.
- Verified on real PostgreSQL 18.7 UAT; journal 7/7, schema/index/FK/enum PASS.
- Real-PostgreSQL canary also passed synthetic invitation cleanup scenarios.

## 3. Configuration changes

- `next.config.ts`: CORS from wildcard `*` to a configured first-party origin only; no origin → no CORS header.
- `public/sw.js`: authenticated HTML is network-only; only static assets cached.
- No change to Production env, Preview env, or Vercel project settings during Stage 2.

## 4. Test-only changes

- `tests/unit/backup-safety.test.ts` — 12 tests.
- `tests/unit/closure-fixes.test.ts` — 16 static assertions.
- `tests/unit/content-access.test.ts` — 4 permission tests.
- `tests/unit/migration-0006-invitations.test.ts` — 8 SQL scenarios.
- `tests/unit/sprint02-integration.test.ts` — 13 integration tests.
- `tests/unit/phase-b-static.test.ts` — parent flag assertion.

## 5. Documentation / evidence / tooling

- `FINAL_AUDIT_CLOSURE/**` — reports and evidence.
- `scripts/backup-db.mjs`, `restore-db.mjs`, `scripts/lib/db-safety.mjs` — TLS/consistent snapshot/restore confirmation.
- UAT/disposable migration/check/reconciliation scripts — verification tooling only.
- `docs/BACKUP-RECOVERY.md` — safety/privacy procedure.
- No runtime application logic hidden in the tooling changes.

## 6. Runtime freeze check

```text
git diff --name-only 27f0b72..8d2f45d -- src drizzle next.config.ts public
(empty)
```

The tested `27f0b72` runtime is byte-identical to the frozen `8d2f45d` runtime. The real-PostgreSQL 38/38 evidence therefore applies to the candidate runtime.

## 7. Review verdict

**PASS.** No unreviewed runtime file, no Production resource change, no migration omission, no test-only file misclassified as runtime. The only Preview-specific configuration defect is C-23 (branch-scoped `NEXT_PUBLIC_APP_URL`/CORS mismatch), documented separately.
