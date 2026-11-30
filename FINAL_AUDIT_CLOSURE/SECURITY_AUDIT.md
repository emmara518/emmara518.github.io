# Security Audit — Closure Candidate

**Candidate:** `audit/closure-26aebcc` @ `8d2f45d1ae943505aaed407ab64c124d3466d9a2`  
**Deployed baseline:** `26aebcc` (pre-closure)  
**Scope:** authentication, session management, RBAC, object-level authorization, input/file handling, headers/CORS/CSP, secrets, infrastructure fail-closed behavior.  
**Constraints:** no Production writes, no owner credential, no real payment, no load/chaos against Production.

## 1. Authentication

| Control | Implementation | Result |
|---|---|---|
| Password hashing | bcrypt cost 12 | PASS |
| Session token | 256-bit opaque token; SHA-256 at rest; legacy upgrade bridge; migration 0005 | PASS |
| Cookie | `httpOnly`, `sameSite=lax`, `secure` in production, 30-day expiry, path `/` | PASS |
| Session rotation | New login deletes prior sessions (single-active policy) | PASS |
| Logout | Deletes current hashed session (and legacy raw row) | PASS |
| Login identifier | Email/username; parent may use phone; normalized lowercase | PASS |
| Enumeration | Invalid login returns a single `BAD_CREDENTIALS` message | PASS |
| Brute force | `auth` limiter 5/15 min default; fail-closed on backend error | PASS |
| Password reset | None; admin-only recovery | **OPEN (A-23)** |
| Demo credentials | Production disposition not verified in this environment | **OPEN (A-12)** |

## 2. Authorization model

- `user_role`: student, parent, center, teacher, assistant, admin.
- `ADMIN_ROLES = [teacher, admin]`; `CONSOLE_ROLES = [teacher, assistant, admin]`.
- Super Admin (`admin`) is required for assistants, coupons, orders, payment channels/requests, sessions, user role/profile, wallet adjustment, manual enrollment, parent links, subscriptions.
- Granular permissions: admin implicit; teacher only `TEACHER_GRANTS`; assistant default-deny and only explicit grants.
- `requirePermission` returns 401/403 before any data query.
- `requireSuperAdmin` accepts only `admin`.
- All **55 admin routes** have a server-side gate (25 Super Admin, 30 granular).
- `isAdminRole` is a console-shell predicate, not a data authorization. The candidate introduced `hasStaffPermission` for content access (C-01).

### Object-level checks

| Object | Boundary |
|---|---|
| Course content/files | Enrollment unless free preview; staff `content.view` |
| Community posts/replies | Course enrollment or group scope; approved-or-own status; staff `community.manage` |
| Parent child | `parent_links(parent_id, student_id)` row |
| Exam attempt | Active enrollment + one server-owned start per exam/user + `lockExam` |
| Assignment | Enrollment + published course + due date + graded lock |
| Notification | `user_id = session user` |
| Session | `user_id = session user` |
| Payment proof | Private key; Super Admin delivery only |
| Wallet/order/invoice | Scoped to user or Super Admin |

## 3. Web security headers

| Header | Deployed `26aebcc` | Candidate |
|---|---|---|
| HSTS | `max-age=63072000; includeSubDomains; preload` | same |
| `X-Content-Type-Options` | `nosniff` | same |
| Referrer-Policy | `strict-origin-when-cross-origin`; `/setup-password` no-referrer | same |
| Permissions-Policy | camera/mic/geolocation/payment disabled | same |
| CSP | present; `unsafe-inline` + `unsafe-eval` | unchanged; **ACCEPTED RISK (A-24 CSP part)** |
| API CORS | `Access-Control-Allow-Origin: *` | origin-only or omitted; **A-24 CORS part FIXED** on candidate |
| `X-XSS-Protection` | `1; mode=block` (legacy) | same |

`unsafe-inline` is required by Next.js hydration without a nonce pipeline. `unsafe-eval` is not required in production but remains; removing it should be tested in a dedicated CSP project. React escaping, no user-supplied HTML rendering, `object-src 'none'`, `base-uri 'self'` and `form-action 'self'` reduce impact.

## 4. Input, upload and storage

- Zod contracts on JSON and query inputs; UUID validation on path ids.
- Drizzle parameterized SQL throughout; no string-concatenated user SQL observed.
- File uploads: MIME allowlist (PDF/images/Office/ZIP/RAR), 50 MB cap for course files, 5 MB cap for payment proofs, generated storage keys, private prefixes (`course-files/`, `proofs/`, `replies/`).
- Private objects served via short-lived signed URLs (default 300s, max 3600s) or gated legacy reads; unsigned direct S3 access returns 403.
- Payment proof keys are generated server-side (`proofs/<uuid>.<ext>`), not accepted from the client.
- Community reply media requires staff, post author, or course/group membership (C-03).
- Legacy `/uploads` reads are gated by `isLegacyUploadKey` and authenticated file rules.

## 5. CSRF / CORS / browser surface

- Session cookie is `SameSite=Lax`; state-changing APIs are JSON/form POSTs, not GET.
- Candidate removes wildcard CORS; a configured `NEXT_PUBLIC_APP_URL` becomes the only allowed origin. Same-origin calls need no CORS.
- No CSRF token is used. `SameSite=Lax` blocks most cross-site POSTs, but a dedicated CSRF token/origin check would be defense-in-depth. **Accepted residual risk** for the current same-origin UI.
- Service worker no longer caches authenticated HTML (A-29).

## 6. Infrastructure fail-closed behavior

| Failure | Behavior |
|---|---|
| Missing/invalid `DATABASE_URL` in production | Refuses PGlite fallback; health 503 (A-02) |
| DB TLS | `rejectUnauthorized:true` outside local (A-15) |
| Redis/limiter backend failure | Fail-closed 503 on sensitive routes (A-09) |
| S3 not configured | Private upload fails closed; no public fallback |
| Registration / parent auto-link / self top-up | Explicit `"true"` required; default false |
| Migration/startup | Production skips `SCHEMA_SQL`; migrations are explicit (A-17) |
| Assistant schema | Canonical migration 0006 + idempotent lazy fallback |
| Invitation duplicate race | Partial unique index + 23505→409 |
| Backup/restore TLS | Always `rejectUnauthorized:true`, provider CA supported; insecure modes rejected (C-19) |
| Backup snapshot | One `REPEATABLE READ READ ONLY` transaction, explicit ROLLBACK (C-19) |

## 7. Findings by severity

### High
- **C-01 FIXED & VERIFIED (candidate):** assistant console role was treated as content admin. Zero-grant assistants could read files/community/assignments through direct API calls.
- **C-03 FIXED & VERIFIED (candidate):** community group id was a filter, not an authorization boundary; pending/custom-group content and reply media could leak.
- **C-08 FIXED & VERIFIED (candidate):** admin wallet debit checked a stale balance; concurrent debits could overdraw.
- **A-12 OPEN (owner):** Production demo-account disposition. This is the only High item that is not a source fix.
- **C-15 OPEN (conditional):** parent phone-only credential; flags are off.
- **C-16 OPEN (release):** deployed `26aebcc` still contains C-01/C-03/C-08.

### Medium
- C-02/C-05/C-06/C-07/C-10/C-17/C-19/C-20/C-22 fixed and verified; C-18 exam timing UX, C-21 retained-UAT wallet test-data drift, and C-23 Preview CORS/app-URL branch mismatch remain open.
- C-19 now includes explicit `verify-full` normalization and an installed-`pg` TLS integration check (client TLSv1.3); no ambiguous `sslmode=require` warning remains.
- C-22: the public Stage 1A evidence exposed three raw UAT UUIDs and a snapshot salt/HMAC; the current package is sanitized (`UAT-ACCOUNT-01..03`, `CANARY-GROUP-*`), and the historical commit `0116b8e` is documented. No history rewrite.
- C-23: Preview CORS returns the `feat/prod-hardening` branch alias, not the canonical audit alias; no wildcard and no Production resource, but the invitation setup URL is branch-misconfigured. Preview env was not changed without owner review.

### Low / accepted
- A-24 CSP part, A-25 pagination, A-26 admin overview, A-27 delivery policy, A-28 disabled UI.

## 8. Security conclusion

The candidate closes all confirmed **source** authorization and financial-integrity defects found in this pass. It is not “100% secure”: the deployed release predates the fixes, the Production demo-account inventory is unverified, parent phone-only linking remains a design risk while enabled, and CSP/CSRF hardening is incomplete. The public evidence package was sanitized (C-22), but the historical UUID exposure in commit `0116b8e` remains in Git history because no rewrite was authorized. Those items are explicitly listed in `OPEN_RISKS_AND_BLOCKERS.md`.
