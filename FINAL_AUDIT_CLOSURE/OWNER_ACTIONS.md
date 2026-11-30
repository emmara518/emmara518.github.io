# Owner Actions

**Candidate:** `audit/closure-26aebcc` @ `8d2f45d1ae943505aaed407ab64c124d3466d9a2`  
**Preview:** `dpl_9nedwtjKaTQp2qfnNM3n7NtmXKVM` — READY, target preview  
**Production:** `26aebcc687dedf1bd1d7deb68b106fd96a2683a3` — unchanged by this audit.

These are the actions only the owner can authorize. Do them in order; do not skip the UAT migration, backup, or Preview blocker.

## A. Review and freeze

- [ ] Review the frozen candidate `8d2f45d1ae943505aaed407ab64c124d3466d9a2` (not just `a586827`).
- [ ] Confirm the runtime diff `26aebcc..8d2f45d` is the reviewed set; confirm no runtime change after the tested `27f0b72`.
- [ ] Confirm no Production secret, connection string, owner password or real payment data is in the diff or evidence package.
- [ ] Merge/cherry-pick only after the owner gates below are accepted.

## B. UAT migration 0006 — COMPLETED

- [x] Verified the isolated UAT identity (`neondb` / `neondb_owner`, host fingerprint `6a096723db60bae5`), not Production (`ef0a4c8ba070c982`).
- [x] Took a fixed logical backup in one `REPEATABLE READ READ ONLY` transaction; checksum + table-count consistency PASS.
- [x] Compared UAT schema with a full migration canary: only `assistant_permissions` and `community_post_likes` were missing.
- [x] Reconciled the missing Drizzle journal for 0000–0005 with exact hashes/timestamps, then applied **0006** through the Drizzle `migrate()` runner.
- [x] Verified journal 7/7, tables/indexes/FK/enum PASS, zero duplicate live invitation groups.
- [x] Real-PostgreSQL **38/38** on a clean disposable UAT database; all financial invariants zero; disposable DB dropped.
- [ ] Reconcile C-21 in retained UAT: 3 synthetic accounts have opening-balance/ledger drift. Root cause is a direct fixture insert; no app flow. Use the documented policy; do not insert arbitrary grants or delete without approval.

**Evidence:** `EVIDENCE/backup-integrity.txt`, `EVIDENCE/uat-migration-preflight.txt`, `EVIDENCE/uat-schema-compare.txt`, `EVIDENCE/uat-migration-0006-postgres.txt`, `EVIDENCE/uat-c21-root-cause.txt`, `EVIDENCE/uat-postgres-38-final.txt`, `EVIDENCE/uat-postgres-financial-reconciliation.txt`, `EVIDENCE/disposable-db-cleanup.txt`.

## C. Preview release gate

- [x] Deploy canonical candidate to Preview only: `dpl_9nedwtjKaTQp2qfnNM3n7NtmXKVM`, target preview, READY.
- [x] Verify release identity: `{"release":"8d2f45d","environment":"preview"}`.
- [x] Verify SSO protection (302 challenge), database/Redis/S3 isolation, flags all false.
- [x] Read-only public/auth smoke: public 200; protected APIs 401; anonymous console shells no data; unknown 404.
- [ ] **Fix C-23**: branch-scoped Preview `NEXT_PUBLIC_APP_URL`/CORS points to the `feat/prod-hardening` alias, not the canonical audit alias. Update branch-scoped Preview env, redeploy and re-smoke. Do not change Production env.
- [ ] Run authenticated Preview GETs with an approved QA actor (student/parent/admin). Do not use owner or public-history credentials.

## D. Production demo-account disposition (A-12)

- [ ] Inventory Production users by role/email using an approved read-only path only.
- [ ] Identify accounts originating from demo/public-history credentials.
- [ ] Disable, delete, or rotate the password; revoke all sessions for each.
- [ ] Record evidence (counts/role only; no passwords).
- [ ] Confirm no `admin`/`teacher` demo account remains active with a known password.

**Acceptance:** zero active demo accounts with public credentials; session table shows no legacy raw-token rows.

## E. Production deployment (separate owner window)

- [ ] Take a verified Production DB backup with the fixed backup utility.
- [ ] Apply migration 0006 to Production using the same reviewed runner and preflight/postflight checks used on UAT.
- [ ] Deploy `8d2f45d` (or a reviewed descendant); do not promote until migration succeeds.
- [ ] Verify `/api/health/version`, SSO/headers, CORS, and one read-only student/admin page with an owner account.
- [ ] Confirm `26aebcc` deployment remains available for rollback until acceptance.

**Acceptance:** Production release identity = candidate SHA; migration applied; headers correct; no unexpected errors.

## F. Keep safety flags closed

- [ ] `PUBLIC_REGISTRATION_ENABLED=false` until onboarding policy is approved.
- [ ] `AUTO_PARENT_LINK_ENABLED=false` until OTP/guardian verification exists (C-15).
- [ ] `WALLET_SELF_TOPUP_ENABLED=false` until a real PSP adapter replaces demo top-up.
- [ ] Never enable a flag merely to make a test pass.

## G. Payment-provider acceptance

- [ ] Provide approved sandbox credentials/test mode (never in chat/source).
- [ ] Run one sandbox card/payment flow end-to-end: order → payment → invoice → subscription.
- [ ] Verify failure/retry behavior and no duplicate order/subscription.
- [ ] Do not enable card payments before this passes.

## H. Product / operational backlog

- [ ] A-23: password-reset policy and secure delivery.
- [ ] A-24 (CSP): nonce-based CSP; remove `unsafe-eval` first.
- [ ] A-25: cursor pagination for admin lists before scale-up.
- [ ] A-26: admin overview `degraded` state instead of silent zeros.
- [ ] A-27: invitation delivery provider/policy.
- [ ] A-28: hide/disable register/top-up UI when flags are off.
- [ ] C-18: per-question exam timing UX decision.
- [ ] C-22: decide whether historical raw-UUID exposure in commit `0116b8e` requires Git history action (owner approval required; none performed).

## I. Evidence to archive after each step

- [ ] UAT/Production migration output and reconciliation results.
- [ ] Preview/Production `/api/health/version` bodies.
- [ ] Header checks (CORS/CSP/HSTS/SSO).
- [ ] Demo-account disposition counts.
- [ ] Payment sandbox receipt (redacted).
- [ ] Final release SHA, deployment IDs, and `EVIDENCE/SHA256SUMS.txt` hash.

## Do not do

- Do not deploy to Production without applying migration 0006 first.
- Do not change Production or shared Preview env merely to make C-23 pass; use a branch-scoped fix.
- Do not enable parent self-registration without OTP/verification.
- Do not run load/soak/chaos against Production.
- Do not paste secrets, DB URLs, cookies or owner passwords into reports, chat or commits.
- Do not claim “100% secure” or “100% complete”; the honest Stage 2 status is `PREVIEW VALIDATED — PENDING PRODUCTION OWNER ACTIONS`.
