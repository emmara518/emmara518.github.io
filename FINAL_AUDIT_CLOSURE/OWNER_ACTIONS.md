# Owner Actions

**Candidate:** `audit/closure-26aebcc` @ `a586827`  
**Production:** `26aebcc` — unchanged by this audit.

These are the actions only the owner can authorize. Do them in order; do not skip the UAT migration or the backup.

## A. Review and merge

- [ ] Review `a586827` (30 files, +835/−137) against `26aebcc`.
- [ ] Confirm no Production secret, connection string, owner password or real payment data is in the diff or evidence package.
- [ ] Merge/cherry-pick to the release branch only after B and C below are accepted.

## B. Apply migration 0006 on isolated UAT first

- [ ] Take a backup/snapshot of the UAT database.
- [ ] Run `drizzle-kit migrate` (or the project’s migration runner) against **UAT only** with `DATABASE_URL` supplied by the environment. Do not use the deleted `drizzle.config.json` placeholder.
- [ ] Verify:
  - `assistant_permissions` and `community_post_likes` exist.
  - `student_invitations_pending_email_unique` and `community_post_likes_unique` exist.
  - exactly one `created_by` FK remains on `student_invitations`.
- [ ] Run `npx vitest run`, the 38/38 UAT smoke, and the read-only reconciliation queries in `FINANCIAL_INTEGRITY_AUDIT.md`.
- [ ] Archive the zero-row reconciliation output.

**Acceptance:** UAT migration + regression green. If any duplicate live invitation existed, confirm the migration revoked all but the newest; notify affected users if necessary.

## C. Production demo-account disposition (A-12)

- [ ] Inventory Production users by role/email (read-only).
- [ ] Identify any account originating from demo/public-history credentials.
- [ ] Disable, delete, or rotate the password; revoke all sessions for each.
- [ ] Record evidence (counts/role only; no passwords).
- [ ] Confirm no `admin`/`teacher` demo account remains active with a known password.

**Acceptance:** zero active demo accounts with public credentials; session table shows no legacy raw-token rows.

## D. Deploy the candidate

- [ ] Deploy `a586827` (or a reviewed descendant) to Preview; confirm `/api/health/version` returns the new SHA and `environment=preview`.
- [ ] Re-run 38/38 against Preview; confirm SSO protection remains active.
- [ ] Take a Production DB backup.
- [ ] Apply migration 0006 to Production in a maintenance window.
- [ ] Deploy to Production; do not promote until migration succeeds.
- [ ] Verify `/api/health/version` shows the new SHA and `environment=production`.
- [ ] Verify anonymous `/admin` and `/dashboard` still return only the redirect shell.
- [ ] Verify `Access-Control-Allow-Origin` is no longer `*` (or is the configured first-party origin only).
- [ ] Verify one real read-only wallet/order page and one admin page with an owner account (do not print credentials).

**Acceptance:** Production release identity = candidate SHA; migration applied; headers correct; no errors in Vercel logs.

## E. Keep safety flags closed until ready

- [ ] `PUBLIC_REGISTRATION_ENABLED` — keep `false` until onboarding policy is approved.
- [ ] `AUTO_PARENT_LINK_ENABLED` — keep `false` until OTP/guardian verification exists (C-15).
- [ ] `WALLET_SELF_TOPUP_ENABLED` — keep `false` until a real PSP adapter replaces the demo top-up.
- [ ] Confirm all three are exactly `"true"` only when intentionally enabled; any other value is false.

## F. Payment-provider acceptance

- [ ] Provide approved sandbox credentials/test mode (never in chat or source).
- [ ] Run one sandbox card/payment flow end-to-end: order → payment → invoice → subscription.
- [ ] Verify failure/retry behavior and that no duplicate order/subscription is created.
- [ ] Do not enable card payments before this passes.

## G. Product / operational backlog

- [ ] A-23: decide password-reset policy; add secure reset when email/SMS delivery is available.
- [ ] A-24 (CSP part): nonce-based CSP; remove `unsafe-eval` in production first.
- [ ] A-25: cursor pagination for admin lists before scale-up.
- [ ] A-26: admin overview `degraded` state instead of silent zeros.
- [ ] A-27: invitation delivery provider/policy.
- [ ] A-28: hide/disable register and top-up UI when flags are off.
- [ ] C-18: decide per-question exam timing UX (incremental save, auto-submit, or total budget).

## H. Evidence to archive after each step

- [ ] UAT migration output and reconciliation zero rows.
- [ ] Preview/Production `/api/health/version` bodies.
- [ ] Header check (CORS/CSP/HSTS).
- [ ] Demo-account disposition counts.
- [ ] Payment sandbox receipt (redacted).
- [ ] Final release SHA and deployment ID.

## Do not do

- Do not deploy `a586827` without applying migration 0006 first.
- Do not enable parent self-registration without OTP/verification.
- Do not run load/soak/chaos against Production.
- Do not paste secrets, DB URLs, cookies or owner passwords into reports, chat or commits.
- Do not claim “100% secure” or “100% complete”; the honest decision is B until the gates above are closed.
