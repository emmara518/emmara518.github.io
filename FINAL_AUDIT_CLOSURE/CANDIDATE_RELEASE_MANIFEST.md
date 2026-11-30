# Candidate Release Manifest

**Frozen:** 2026-11-30  
**Status:** `PREVIEW VALIDATED — PENDING PRODUCTION OWNER ACTIONS`

## Canonical candidate

| Field | Value |
|---|---|
| Full commit SHA | `8d2f45d1ae943505aaed407ab64c124d3466d9a2` |
| Tree SHA | `aafdd7f1db43696515d5525b539b25f66010e727` |
| Branch | `audit/closure-26aebcc` |
| Remote | `origin/audit/closure-26aebcc` |
| Remote HEAD at freeze | `8d2f45d1ae943505aaed407ab64c124d3466d9a2` |
| Production baseline | `26aebcc687dedf1bd1d7deb68b106fd96a2683a3` |
| Production deployment | `dpl_mehgAmxWsQvcpS7LmQ4hwDyRs9Kw` |
| Production alias | `https://emmara518-github-io.vercel.app` |

**Do not use `a586827` as the deployment identity.** It is the original source-closure commit, not the frozen candidate.

## Provenance chain

| Commit | Role | Ancestor of candidate |
|---|---|---|
| `a586827` | Original source closure fixes | YES |
| `0116b8e` | Stage 1A migration 0006 correction + backup safety | YES |
| `6704abb` | Stage 1B backup/evidence/disposable PostgreSQL tooling | YES |
| `27f0b72` | Disposable PostgreSQL identity; commit used for real-PG 38/38 | YES |
| `6deadd4` | Stage 1B validation/scan corrections | YES |
| `8d2f45d` | Latest evidence and handover package | **CANONICAL** |

Runtime diff from `27f0b72` to `8d2f45d`:

```text
src/ drizzle/ next.config.ts public/  ->  (empty)
```

`8d2f45d` is **runtime-identical** to the tested `27f0b72`; the later commits are tooling/docs/evidence only. The full diff review is in `RELEASE_DIFF_REVIEW.md`.

## Preview release identity

| Field | Value |
|---|---|
| Deployment ID | `dpl_9nedwtjKaTQp2qfnNM3n7NtmXKVM` |
| Deployment URL | `https://emmara518-github-en2aikcrm-egypthub.vercel.app` |
| Branch alias | `https://emmara518-github-io-git-audit-closure-26aebcc-egypthub.vercel.app` |
| Target | `preview` |
| Status | `READY` |
| Release endpoint | `{"release":"8d2f45d","environment":"preview"}` |
| SSO protection | `all_except_custom_domains` |
| Git fork protection | `true` |

## Verified artifacts / evidence

| Claim | Evidence |
|---|---|
| Candidate identity and ancestry | `EVIDENCE/candidate-git-identity.txt` |
| Runtime diff vs Production baseline | `EVIDENCE/candidate-runtime-diff.txt` |
| Preview deployment/build | `EVIDENCE/vercel-preview-deployment.txt`, `EVIDENCE/preview-build-logs.txt` |
| Preview release identity | `EVIDENCE/preview-release-identity.txt` |
| Preview security headers | `EVIDENCE/preview-security-headers.txt` |
| Preview auth smoke | `EVIDENCE/preview-auth-smoke.txt` |
| Preview data isolation | `EVIDENCE/preview-data-isolation.txt` |
| Preview feature flags | `EVIDENCE/preview-feature-flags.txt` |
| Unit/integration | `EVIDENCE/unit-369.txt` — 369/369 |
| Real-PostgreSQL 38/38 | `EVIDENCE/uat-postgres-38-final.txt` — 38/38 at `27f0b72`, runtime-identical to candidate |
| Clean financial reconciliation | `EVIDENCE/uat-postgres-financial-reconciliation.txt` — all zero |
| TLS integration | `EVIDENCE/postgres-tls-validation.txt` — TLSv1.3 |
| Migration 0006 | `drizzle/0006_closure_integrity.sql`, hash `f9feaafd39fa8a8e51b743c46526e378bf045878` |
| Backup/TLS safety | `EVIDENCE/backup-integrity.txt` |
| Public evidence scan | `EVIDENCE/public-evidence-scan.txt` |

## Freeze rule

- No runtime file (`src/`, `drizzle/`, `next.config.ts`, `public/`, runtime configuration) may change without a new full test pass and a new candidate SHA.
- Stage 2 reports/evidence are documentation-only and do not alter the canonical runtime SHA.
- No merge, Production deploy, Production migration or Production environment change is authorized by this manifest.
- Production remains exactly at `26aebcc`.

## Open blockers (not runtime regressions)

- **C-23:** Preview `NEXT_PUBLIC_APP_URL`/CORS points to the `feat/prod-hardening` branch alias, not the canonical audit alias; invitation setup URL is misconfigured. Owner must fix branch-scoped Preview env.
- **A-12:** Production demo-account inventory remains OPEN.
- **C-21:** Retained-UAT wallet/ledger drift remains OPEN; clean disposable database is separate evidence.
- **C-16:** Production migration 0006 + deploy remain owner actions.
- Hosted Preview full-write 38/38 was **NOT RUN**; the verified real-PostgreSQL 38/38 was executed on a disposable UAT database, not against Preview.
