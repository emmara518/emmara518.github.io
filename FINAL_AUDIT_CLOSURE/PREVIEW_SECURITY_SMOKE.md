# Preview Security Smoke

**Deployment:** `dpl_9nedwtjKaTQp2qfnNM3n7NtmXKVM`  
**Canonical SHA:** `8d2f45d1ae943505aaed407ab64c124d3466d9a2`  
**Target:** preview  
**Production:** unchanged `26aebcc`

## 1. Security headers (authenticated bypass, no cookies recorded)

| Header | Observed |
|---|---|
| HSTS | `max-age=63072000; includeSubDomains; preload` |
| CSP | present; `unsafe-inline`/`unsafe-eval` remain (A-24 accepted risk) |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `strict-origin-when-cross-origin`; `/setup-password` = `no-referrer` |
| `Permissions-Policy` | camera/mic/geolocation/payment disabled |
| `Cache-Control` `/setup-password` | `private, no-cache, no-store, max-age=0` |
| `Cache-Control` `/admin` shell | `private, no-cache, no-store, max-age=0` |
| `X-Robots-Tag` | `noindex` |
| CORS | specific origin, **no wildcard** |
| CORS origin matches audit alias | **NO — C-23** |
| `Vary` | `Origin` |

Evidence: `EVIDENCE/preview-security-headers.txt`.

## 2. Deployment protection

- Unauthenticated `https://emmara518-github-en2aikcrm-egypthub.vercel.app/` → **302** to `vercel.com/sso-api`.
- `X-Frame-Options: DENY`, `X-Robots-Tag: noindex`.
- SSO nonce/cookie values redacted; no bypass token recorded.
- Result: **SSO ACTIVE**.

## 3. Anonymous / authorization smoke

| Path | Status | Notes |
|---|---|---|
| `/api/v1/me/dashboard` | 401 | no body data |
| `/api/v1/admin/users` | 401 | no body data |
| `/admin` | 200 shell | `NEXT_REDIRECT` to `/login?next=/admin`; no student/parent email, invoice or ledger data |
| `/dashboard` | 200 shell | `NEXT_REDIRECT` to `/login?next=/dashboard`; no protected data |
| `/definitely-missing` | 404 | expected |

Evidence: `EVIDENCE/preview-auth-smoke.txt`, `EVIDENCE/preview-anonymous-shell.txt`.

## 4. Public surfaces

Homepage, courses, catalog, API courses, login, setup-password, manifest, robots, sitemap, health and version all returned **200**. No unexpected DB initialization failure or Redis failure was observed.

## 5. CORS finding — C-23 OPEN

Observed:

```text
Access-Control-Allow-Origin: https://emmara518-github-io-git-feat-prod-hardening-egypthub.vercel.app
```

Intended:

```text
https://emmara518-github-io-git-audit-closure-26aebcc-egypthub.vercel.app
```

- Wildcard `*`: **NO**.
- Production resource exposure: **NO**.
- Canonical audit origin match: **NO**.
- `NEXT_PUBLIC_APP_URL` in Preview env pull: **empty**.
- Project-wide/branch env change: **NOT MADE** (owner review required).
- Impact: cross-origin CORS and invitation setup URL may target the `feat/prod-hardening` alias instead of the audit Preview.

Status: **C-23 OPEN**. This is a Preview environment configuration blocker, not a runtime source regression.

## 6. Feature flags

| Flag | Preview state |
|---|---|
| `PUBLIC_REGISTRATION_ENABLED` | false |
| `AUTO_PARENT_LINK_ENABLED` | false |
| `WALLET_SELF_TOPUP_ENABLED` | false |

No flag was enabled or changed. Raw values are not recorded.

## 7. Not run

- Authenticated Preview GET with an approved QA actor: **NOT RUN** — no approved Preview QA credential was used.
- Hosted Preview 38/38 write workflow: **NOT RUN** — no disposable DB was attached to Preview; the real-PostgreSQL 38/38 on a disposable UAT database remains the authoritative code evidence.
- Real payment: not run.

## 8. Result

**Read-only Preview security smoke: PASS with C-23 OPEN.**  
No wildcard CORS, no Production data, SSO active, anonymous authorization correctly denied, and no protected data in anonymous shells. Full hosted write testing and the C-23 branch-scoped env correction remain owner actions.
