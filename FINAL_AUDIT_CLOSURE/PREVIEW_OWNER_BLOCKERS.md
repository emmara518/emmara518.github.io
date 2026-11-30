# Preview Owner Blockers

**Candidate:** `8d2f45d1ae943505aaed407ab64c124d3466d9a2`  
**Preview deployment:** `dpl_9nedwtjKaTQp2qfnNM3n7NtmXKVM` (`READY`, target preview)  
**Production:** unchanged `26aebcc`

## Blockers

| ID | Severity | Item | Evidence | Required owner action |
|---|---|---|---|---|
| C-23 | Medium | Preview CORS/app URL points to `feat/prod-hardening` alias, not canonical audit alias; invitation setup URL is misconfigured | `EVIDENCE/preview-security-headers.txt`, `EVIDENCE/preview-data-isolation.txt` | Correct the branch-scoped Preview `NEXT_PUBLIC_APP_URL` to the canonical audit alias (or an approved stable Preview URL), then redeploy and re-smoke. Do not change Production env. |
| A-12 | High | Production demo-account inventory/rotation still unverified | No approved Production DB path used | Read-only inventory; disable/rotate/revoke demo accounts and sessions; record evidence. |
| C-21 | Medium | Retained-UAT wallet/ledger drift in 3 synthetic accounts remains OPEN | `EVIDENCE/uat-c21-root-cause.txt`, `EVIDENCE/uat-financial-reconciliation.txt` | Approve a policy to reconcile or reset the affected UAT test accounts; do not insert arbitrary grants or mutate balances without approval. |
| C-16 | High | Production still runs `26aebcc`; migration 0006/fixes are not deployed | `EVIDENCE/production-baseline.txt` | Separate owner-approved Production backup + 0006 + deploy window. |
| Hosted 38/38 | Verification gap | Preview full-write 38/38 was not run | `PREVIEW_SECURITY_SMOKE.md` | Attach a disposable PostgreSQL target to Preview via approved deployment-specific overrides, or accept the disposable-UAT 38/38 evidence for the runtime-identical candidate. |
| Preview QA actor | Verification gap | Authenticated Preview GETs for student/parent/admin were not run | `PREVIEW_SECURITY_SMOKE.md` | Provide an approved Preview QA actor; do not use public-history/owner credentials. |
| Production branch config | Verification gap | Vercel CLI does not expose the Production branch setting; project Git association/protection were verified, branch config was not | `EVIDENCE/preview-data-isolation.txt` | Owner confirms Production branch and Preview branch behavior in Vercel project settings. |
| Production Redis/S3 | Verification gap | Production env listing exposes no Redis/S3/app URL values; Preview isolation was verified against the explicit UAT resources | `EVIDENCE/preview-data-isolation.txt` | Owner confirms Production resource scopes; no shared values were observed. |

## What is not blocked

- Preview deployment is READY with canonical identity `8d2f45d`.
- Preview database host is UAT (`6a096723db60bae5`), not Production (`ef0a4c8ba070c982`).
- Preview feature flags are all false.
- SSO is active; anonymous protected APIs return 401; anonymous console shells contain no protected data.
- Security headers (HSTS/CSP/nosniff/referrer/permissions) are present.
- Public surfaces return 200; unknown route returns 404.
- Runtime diff after the tested `27f0b72` is empty; the 38/38 real-PostgreSQL evidence applies to the frozen runtime.

## Decision

`PREVIEW VALIDATED — PENDING PRODUCTION OWNER ACTIONS`

The preview is a valid, isolated release-candidate deployment. It is not Production closure certification. C-23 must be fixed and re-smoked before the Preview is used for full hosted invitation/auth acceptance or before any Production change window.
