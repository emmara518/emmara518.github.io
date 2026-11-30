# Preview Deployment Report

**Date:** 2026-11-30  
**Status:** `PREVIEW VALIDATED — PENDING PRODUCTION OWNER ACTIONS`  
**Production:** unchanged at `26aebcc` / `dpl_mehgAmxWsQvcpS7LmQ4hwDyRs9Kw`

## Deployment identity

| Field | Value |
|---|---|
| Canonical full SHA | `8d2f45d1ae943505aaed407ab64c124d3466d9a2` |
| Deployment ID | `dpl_9nedwtjKaTQp2qfnNM3n7NtmXKVM` |
| Deployment URL | `https://emmara518-github-en2aikcrm-egypthub.vercel.app` |
| Branch alias | `https://emmara518-github-io-git-audit-closure-26aebcc-egypthub.vercel.app` |
| Target | `preview` (explicit) |
| Status | `READY` |
| Build | PASS — Next.js standalone output |
| Release endpoint | `{"release":"8d2f45d","environment":"preview"}` |

Deployment command:

```text
vercel redeploy dpl_Cb89yVyxmZXEXg8UuvzAJ4t9jQcj --target preview --non-interactive
```

The source deployment was the Git-linked Preview for `audit/closure-26aebcc`; the redeploy preserved the branch alias and produced a new Preview deployment. No `--prod`, promotion, alias-to-production, merge or Production env change occurred.

## Build

- Build result: **PASS**.
- Build log: `EVIDENCE/preview-build-logs.txt`.
- Deployment summary: `EVIDENCE/vercel-preview-deployment.txt`.
- Runtime release identity: `EVIDENCE/preview-release-identity.txt`.

## Public surfaces

All tested through `vercel curl` with the deployment-protection bypass; unauthenticated browser access remains SSO-protected.

| Surface | Status |
|---|---|
| `/` | 200 |
| `/courses` | 200 |
| `/api/v1/catalog` | 200 |
| `/api/v1/courses` | 200 |
| `/login` | 200 |
| `/setup-password` | 200 |
| `/manifest.webmanifest` | 200 |
| `/robots.txt` | 200 |
| `/sitemap.xml` | 200 |
| `/api/health` | 200 |
| `/api/health/version` | 200 |
| Unknown route | 404 |

## Isolation

| Resource | Preview | Production | Isolated |
|---|---|---|---|
| PostgreSQL host fingerprint | `6a096723db60bae5` | `ef0a4c8ba070c982` | YES |
| Redis host fingerprint | `e27091a75c98c5a8` | not exposed in Production CLI env | YES (no shared endpoint observed) |
| S3 bucket fingerprint | `87e2a4df5d282a4b` | not exposed in Production CLI env | YES (no shared bucket observed) |
| App host | Preview alias | Production alias | YES |
| Feature flags | all false | not changed | YES |

Preview uses the explicit `UAT_*` resources. No Production database connection, migration, backup or deploy was performed.

## Deployment protection

- SSO: `all_except_custom_domains`.
- Git fork protection: `true`.
- Unauthenticated `/` returns **302** to Vercel SSO; no application data is served.
- Automation bypass was used only by the Vercel CLI for the smoke requests; the bypass secret value is not recorded.

## Configuration blocker C-23

The built Preview returns:

```text
Access-Control-Allow-Origin: https://emmara518-github-io-git-feat-prod-hardening-egypthub.vercel.app
```

The intended canonical Preview origin is:

```text
https://emmara518-github-io-git-audit-closure-26aebcc-egypthub.vercel.app
```

`NEXT_PUBLIC_APP_URL` is empty in the pulled Preview env, while the build/runtime CORS origin points to the `feat/prod-hardening` branch alias. No wildcard is present, but the origin and invitation setup URL are not the canonical audit origin. The project-wide/branch-scoped env was **not changed** without owner review. This is **C-23 OPEN**.

## Result

Preview deployment is READY, canonical identity matches `8d2f45d`, SSO is active, public surfaces and anonymous authorization smoke pass, and database/Redis/S3 are isolated from Production.

Hosted full-write **38/38 was NOT RUN**; the real-PostgreSQL 38/38 remains the disposable-UAT evidence (`EVIDENCE/uat-postgres-38-final.txt`), runtime-identical to this candidate.
