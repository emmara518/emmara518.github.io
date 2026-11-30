# Parent / Student / Payment Lifecycle Audit

**Candidate:** `audit/closure-26aebcc` @ `8d2f45d1ae943505aaed407ab64c124d3466d9a2`  
**Method:** endpoint-by-endpoint source review + PGlite integration + recovered real-PostgreSQL/Preview evidence. No Production writes.

## 1. Parent lifecycle

| Step | Endpoint / code | Expected authorization | Actual on candidate | Result |
|---|---|---|---|---|
| Parent self-registration | `POST /api/v1/auth/register-parent` | Public registration flag + separate auto-link flag; rate limited | Requires **both** `PUBLIC_REGISTRATION_ENABLED` and `AUTO_PARENT_LINK_ENABLED`; returns `PARENT_LINK_DISABLED` otherwise | PASS (C-07) |
| Guardian phone match | `linkParentByGuardianPhone` | Only students with the exact guardian phone; no cross-family link | Trims phone; links all matching student rows; unique `(parent, student)` | PASS with C-15 risk |
| Parent login | `POST /api/v1/auth/login` | Phone identifier for `parent` role; bcrypt; rate limited | Phone normalized to lowercase, parent-only lookup, bcrypt verify, session rotation | PASS |
| Children list | `GET /api/v1/parent/children` | `parent` or `admin` role; only linked children | Role gate + `parent_links.parentId = session user`; admin without a link sees none | PASS |
| Child detail | `GET /api/v1/parent/children/[id]` | Link row is the authorization boundary | `parent_links(parentId, studentId)` required; otherwise 403 `NOT_LINKED` | PASS |
| Child progress | `parent.service.getChildProgress` | Only enrolled courses of the linked child | Enrollments filtered by child + active status; attempts limited to those courses | PASS |

**C-15 (OPEN):** the guardian phone is the only credential. If both flags are enabled, anyone who knows a student’s guardian phone can register as that parent and see the child’s email, grade, progress and exam scores. Production keeps both flags false; owner must add OTP/verification before enabling. This is an inherent design risk, not a code regression.

## 2. Student lifecycle

| Step | Endpoint / code | Expected authorization | Actual on candidate | Result |
|---|---|---|---|---|
| Student self-registration | `POST /api/v1/auth/register` | Fail-closed public flag + auth rate limit | `PUBLIC_REGISTRATION_ENABLED` required; auto parent-link separately gated | PASS |
| Invitation creation | `POST /api/v1/admin/users/create-student` | Super Admin; invitation rate limit | Super Admin + per-actor limiter; returns one-time setup URL | PASS |
| Invitation consume | `POST /api/v1/auth/student-setup` | Single-use hashed token, expiry, fail-closed limiter | Atomic `UPDATE ... WHERE consumed_at IS NULL`; 410 on replay; 23505→409 on duplicate email | PASS |
| Invitation pending uniqueness | `student_invitations` | At most one live invitation per email | Partial unique index + expired-row revocation + 23505 translation | PASS (A-20) |
| Login / logout | `POST /auth/login`, `POST /auth/logout` | Session rotation; logout revokes current session | Single-active-session policy; hashed token deletion | PASS |
| Identity | `GET /auth/me` | Optional session; no privileged data | Returns `null` user when unauthenticated | PASS |
| Dashboard | `GET /me/dashboard` | Authenticated; own data only | Queries scoped by `userId` | PASS |
| Wallet | `GET /me/dashboard`, `POST /me/wallet/topup` | Own wallet; top-up fail-closed flag | Wallet scoped by user; `WALLET_SELF_TOPUP_ENABLED` required; rate limited | PASS |
| Progress | `POST /videos/[id]/progress` | Active enrollment unless free preview; server-derived completion | Course row lock; `normalizeWatchedSeconds`; zero-watch cannot complete; sequential guard | PASS (A-03) |
| Views | `POST /videos/[id]/view` | Active enrollment unless free preview; max views | Scoped by user/video/course; rate limited | PASS |
| Course content | `GET /courses/[slug]` | Public marketing shell; locked video IDs nulled | Enrolled path uses learning-room decisions; anonymous locked IDs null | PASS |
| Enrollment | `POST /courses/[slug]/enroll` | `course:enroll`, published course, wallet balance, coupon | Transaction + course lock + conditional debit + unique subscription row | PASS (A-01/A-07/C-06) |
| Codes | `POST /me/codes/redeem` | `wallet:use`; code kind/amount/expiry/use count | Atomic redemption + conditional coupon reserve; reactivates cancelled subscription | PASS |
| Parent access | `GET /parent/children` | Parent/admin only | Role gate + link ownership | PASS |
| Sessions | `GET/DELETE /me/sessions` | Own sessions only | Scoped by authenticated user; delete revokes user’s sessions | PASS |

## 3. Payment lifecycle

### 3.1 Wallet purchase state machine

```
published course + no active subscription
  → validate coupon (optional)
  → reserve coupon (conditional usedCount)
  → conditional wallet debit (balance >= total)
  → order(paid) → payment(wallet,succeeded) → invoice(unique) → subscription(active)
  → notification + audit log
```

- One database transaction; any failure rolls back coupon, debit, order, invoice and subscription.
- Course row lock serializes purchase/redemption for the same course.
- Unique `(user_id, course_id)` subscription row; cancelled/expired rows are reactivated instead of duplicated.
- Real-PostgreSQL evidence: competing purchases and concurrent enrollment PASS.

### 3.2 Manual / center enrollment

`POST /api/v1/admin/billing/manual-enroll` (Super Admin only):

- Resolves student by email and published course.
- Locks the course row, checks for an active subscription (409 if already active).
- Inserts `order(paid)`, `invoice(unique INV-M-…)`, **`payment(provider=manual, succeeded)`** and `subscription(active)` in one transaction.
- Writes an audit log with amount/method.
- C-09 fixed the missing payment row.

### 3.3 Payment-request state machine

```
student uploads private proof (PNG/JPG/WEBP ≤5 MB, rate limited)
  → payment_request(pending)
  → admin issue (Super Admin): coupon(wallet_balance|course_access, maxUses=1)
       + request(approved, issuedCode, reviewedBy) + notification
  → student redeems code in wallet
```

Reject path: `request(rejected, note, reviewedBy)` + notification in one transaction; pending-only guard prevents double review.

| Control | Result |
|---|---|
| Screenshot storage | Private `proofs/` key; admin-only signed/legacy delivery |
| Upload validation | MIME allowlist, 5 MB cap, `upload` rate limit |
| Issue idempotency | Pending-only conditional update; transaction rollback on conflict |
| Reject idempotency | Pending-only conditional update; now transactional (C-14) |
| Code entropy | 8 random bytes mapped to 32-char alphabet (`DROS-XXXX-XXXX`); modulo bias noted but ~40 bits; one use |
| Amount bounds | Request 50–50,000 EGP; admin issue amount > 0; code `wallet_balance` amount validated on redeem |

### 3.4 Admin financial controls

| Endpoint | Control |
|---|---|
| `POST /admin/users/[id]/wallet` | Super Admin; conditional `balance + amount >= 0` in the UPDATE; ledger row + notification + audit (C-08) |
| `POST /admin/billing/manual-enroll` | Super Admin; full order/payment/invoice/subscription chain |
| `GET /admin/orders` | Super Admin read-only |
| `PATCH /admin/subscriptions/[id]`, `POST .../cancel` | Super Admin; status/date changes |
| `GET /admin/payment-requests`, `GET .../screenshot` | Super Admin |
| Coupon create/batch/update/delete | Super Admin |

## 4. Invariants checked

- Wallet balance never negative under purchase or admin debit.
- One subscription row per user/course; reactivation preserves uniqueness.
- Every paid order has a payment row and an invoice (wallet and manual paths).
- Coupon `usedCount` never exceeds `maxUses`; one redemption per user/code.
- Payment request reviewed at most once; issue/reject are transactional.
- Parent access requires a link row; no link, no child data.
- Invitation consumed at most once; replay returns 410.

## 5. Residual risks

- C-15 parent phone-only credential (flags off).
- C-18 per-question exam timing UX (not a parent/payment issue, listed for completeness).
- Real payment-provider acceptance was not run (no approved test credentials).
- Production reconciliation queries are provided in `FINANCIAL_INTEGRITY_AUDIT.md`; they were not executed against Production in this audit.
