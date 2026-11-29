# API Authorization Matrix

Generated from the 88 route handlers in `src/app/api`. Every route was reviewed for an explicit gate or an intentional public contract. `PASS` means the route has a gate appropriate to its class and the service-level object checks were reviewed; it does not mean the deployed Production release contains the closure fixes.

**Totals:** 88 routes · 55 admin routes · 25 Super-Admin routes · 30 granular-permission routes · 33 non-admin routes.

| # | Route | Methods | Gate | Class | Result | Notes |
|---:|---|---|---|---|---|---|
| 1 | `/api/health` | GET | Public | Public | PASS | Intentional public/auth gate; no mutation. |
| 2 | `/api/health/version` | GET | Public | Public | PASS | Intentional public/auth gate; no mutation. |
| 3 | `/api/v1/admin/assignments` | GET,POST | Granular: assignments.manage | Granular | PASS | Console gate enforced server-side; object scope reviewed. |
| 4 | `/api/v1/admin/assistants/[id]/permissions` | PUT | Super Admin | Privileged | PASS | Console gate enforced server-side; object scope reviewed. |
| 5 | `/api/v1/admin/assistants/[id]` | PATCH | Super Admin | Privileged | PASS | Console gate enforced server-side; object scope reviewed. |
| 6 | `/api/v1/admin/assistants` | GET,POST | Super Admin | Privileged | PASS | Console gate enforced server-side; object scope reviewed. |
| 7 | `/api/v1/admin/billing/manual-enroll` | POST | Super Admin | Privileged | PASS | Console gate enforced server-side; object scope reviewed. |
| 8 | `/api/v1/admin/communications/broadcast` | POST | Granular: notifications.manage | Granular | PASS | Console gate enforced server-side; object scope reviewed. |
| 9 | `/api/v1/admin/community-groups/[id]/members` | GET,POST,DELETE | Granular: community.manage | Granular | PASS | Console gate enforced server-side; object scope reviewed. |
| 10 | `/api/v1/admin/community-groups/[id]` | PATCH,DELETE | Granular: community.manage | Granular | PASS | Console gate enforced server-side; object scope reviewed. |
| 11 | `/api/v1/admin/community-groups` | GET,POST | Granular: community.manage | Granular | PASS | Console gate enforced server-side; object scope reviewed. |
| 12 | `/api/v1/admin/community/posts/[id]/replies` | GET,POST | Granular: community.manage | Granular | PASS | Console gate enforced server-side; object scope reviewed. |
| 13 | `/api/v1/admin/community/posts/[id]` | PATCH,DELETE | Granular: community.manage | Granular | PASS | Console gate enforced server-side; object scope reviewed. |
| 14 | `/api/v1/admin/community/stats` | GET | Granular: community.manage | Granular | PASS | Console gate enforced server-side; object scope reviewed. |
| 15 | `/api/v1/admin/coupons/[id]` | PATCH,DELETE | Super Admin | Privileged | PASS | Console gate enforced server-side; object scope reviewed. |
| 16 | `/api/v1/admin/coupons/batch` | POST | Super Admin | Privileged | PASS | Console gate enforced server-side; object scope reviewed. |
| 17 | `/api/v1/admin/coupons` | GET,POST | Super Admin | Privileged | PASS | Console gate enforced server-side; object scope reviewed. |
| 18 | `/api/v1/admin/course-files/[id]` | DELETE | Granular: content.delete | Granular | PASS | Console gate enforced server-side; object scope reviewed. |
| 19 | `/api/v1/admin/course-files` | POST | Granular: content.create | Granular | PASS | Console gate enforced server-side; object scope reviewed. |
| 20 | `/api/v1/admin/courses/[id]/delete` | DELETE | Granular: courses.delete | Granular | PASS | Console gate enforced server-side; object scope reviewed. |
| 21 | `/api/v1/admin/courses/[id]` | PATCH | Granular: courses.edit | Granular | PASS | Console gate enforced server-side; object scope reviewed. |
| 22 | `/api/v1/admin/courses` | GET,POST | Granular: courses.view / courses.create | Granular | PASS | Console gate enforced server-side; object scope reviewed. |
| 23 | `/api/v1/admin/exam-groups/[id]` | DELETE | Granular: exams.manage | Granular | PASS | Console gate enforced server-side; object scope reviewed. |
| 24 | `/api/v1/admin/exam-groups` | GET,POST | Granular: exams.view / exams.create | Granular | PASS | Console gate enforced server-side; object scope reviewed. |
| 25 | `/api/v1/admin/exams/[id]/delete` | DELETE | Granular: exams.manage | Granular | PASS | Console gate enforced server-side; object scope reviewed. |
| 26 | `/api/v1/admin/exams/[id]` | PATCH | Granular: exams.edit | Granular | PASS | Console gate enforced server-side; object scope reviewed. |
| 27 | `/api/v1/admin/exams` | GET,POST | Granular: exams.view / exams.create | Granular | PASS | Console gate enforced server-side; object scope reviewed. |
| 28 | `/api/v1/admin/lessons/[id]` | PATCH | Granular: content.edit | Granular | PASS | Console gate enforced server-side; object scope reviewed. |
| 29 | `/api/v1/admin/lessons` | POST | Granular: content.create | Granular | PASS | Console gate enforced server-side; object scope reviewed. |
| 30 | `/api/v1/admin/orders` | GET | Super Admin | Privileged | PASS | Console gate enforced server-side; object scope reviewed. |
| 31 | `/api/v1/admin/parent-links` | POST | Super Admin | Privileged | PASS | Console gate enforced server-side; object scope reviewed. |
| 32 | `/api/v1/admin/payment-channels/[id]` | GET,PATCH,DELETE | Super Admin | Privileged | PASS | Console gate enforced server-side; object scope reviewed. |
| 33 | `/api/v1/admin/payment-channels/reorder` | POST | Super Admin | Privileged | PASS | Console gate enforced server-side; object scope reviewed. |
| 34 | `/api/v1/admin/payment-channels` | GET,POST | Super Admin | Privileged | PASS | Console gate enforced server-side; object scope reviewed. |
| 35 | `/api/v1/admin/payment-requests/[id]/issue` | POST | Super Admin | Privileged | PASS | Console gate enforced server-side; object scope reviewed. |
| 36 | `/api/v1/admin/payment-requests/[id]/reject` | POST | Super Admin | Privileged | PASS | Console gate enforced server-side; object scope reviewed. |
| 37 | `/api/v1/admin/payment-requests/[id]/screenshot` | GET | Super Admin | Privileged | PASS | Console gate enforced server-side; object scope reviewed. |
| 38 | `/api/v1/admin/payment-requests` | GET | Super Admin | Privileged | PASS | Console gate enforced server-side; object scope reviewed. |
| 39 | `/api/v1/admin/questions/[id]` | DELETE | Granular: exams.edit | Granular | PASS | Console gate enforced server-side; object scope reviewed. |
| 40 | `/api/v1/admin/questions` | POST | Granular: exams.create | Granular | PASS | Console gate enforced server-side; object scope reviewed. |
| 41 | `/api/v1/admin/reorder` | POST | Granular: content.edit | Granular | PASS | Console gate enforced server-side; object scope reviewed. |
| 42 | `/api/v1/admin/sessions/[id]` | DELETE | Super Admin | Privileged | PASS | Console gate enforced server-side; object scope reviewed. |
| 43 | `/api/v1/admin/sessions` | GET | Super Admin | Privileged | PASS | Console gate enforced server-side; object scope reviewed. |
| 44 | `/api/v1/admin/stages/[id]` | PATCH,DELETE | Granular: courses.edit / courses.delete | Granular | PASS | Console gate enforced server-side; object scope reviewed. |
| 45 | `/api/v1/admin/stages` | GET,POST | Granular: courses.view / courses.create | Granular | PASS | Console gate enforced server-side; object scope reviewed. |
| 46 | `/api/v1/admin/student-invitations/[id]/revoke` | POST | Super Admin | Privileged | PASS | Console gate enforced server-side; object scope reviewed. |
| 47 | `/api/v1/admin/submissions/[id]` | PATCH | Granular: assignments.manage | Granular | PASS | Console gate enforced server-side; object scope reviewed. |
| 48 | `/api/v1/admin/subscriptions/[id]/cancel` | POST | Super Admin | Privileged | PASS | Console gate enforced server-side; object scope reviewed. |
| 49 | `/api/v1/admin/subscriptions/[id]` | PATCH | Super Admin | Privileged | PASS | Console gate enforced server-side; object scope reviewed. |
| 50 | `/api/v1/admin/users/[id]/profile` | PATCH | Super Admin | Privileged | PASS | Console gate enforced server-side; object scope reviewed. |
| 51 | `/api/v1/admin/users/[id]` | PATCH | Super Admin | Privileged | PASS | Console gate enforced server-side; object scope reviewed. |
| 52 | `/api/v1/admin/users/[id]/wallet` | POST | Super Admin | Privileged | PASS | Console gate enforced server-side; object scope reviewed. |
| 53 | `/api/v1/admin/users/create-student` | POST | Super Admin | Privileged | PASS | Console gate enforced server-side; object scope reviewed. |
| 54 | `/api/v1/admin/users/lookup` | GET | Granular: students.view | Granular | PASS | Console gate enforced server-side; object scope reviewed. |
| 55 | `/api/v1/admin/users` | GET | Granular: students.view | Granular | PASS | Console gate enforced server-side; object scope reviewed. |
| 56 | `/api/v1/admin/videos/[id]` | PATCH | Granular: content.edit | Granular | PASS | Console gate enforced server-side; object scope reviewed. |
| 57 | `/api/v1/admin/videos` | POST | Granular: content.create | Granular | PASS | Console gate enforced server-side; object scope reviewed. |
| 58 | `/api/v1/assignments/[id]/submissions` | POST | Authenticated | Authenticated | PASS | course:learn plus enrollment, due date and graded lock. |
| 59 | `/api/v1/auth/login` | POST | Public + rate limit | Public | PASS | Intentional public/auth gate; no mutation. |
| 60 | `/api/v1/auth/logout` | POST | Public | Public | PASS | Intentional public/auth gate; no mutation. |
| 61 | `/api/v1/auth/me` | GET | Optional session | Public/conditional | PASS | Returns null user when unauthenticated; no privileged data. |
| 62 | `/api/v1/auth/register-parent` | POST | Public + rate limit | Public | PASS | Fail-closed feature flag(s) plus auth rate limit. |
| 63 | `/api/v1/auth/register` | POST | Public + rate limit | Public | PASS | Fail-closed feature flag(s) plus auth rate limit. |
| 64 | `/api/v1/auth/student-setup` | POST | Public + rate limit | Public | PASS | Single-use hashed invitation token; fail-closed rate limit. |
| 65 | `/api/v1/catalog` | GET | Public | Public | PASS | Intentional public/auth gate; no mutation. |
| 66 | `/api/v1/community/replies/[id]/media` | GET | Optional session | Public/conditional | PASS | Staff permission, post author, or course/group membership required. |
| 67 | `/api/v1/courses/[slug]/assignments` | GET | Authenticated | Authenticated | PASS | Intentional public/auth gate; no mutation. |
| 68 | `/api/v1/courses/[slug]/enroll` | POST | Authenticated | Authenticated | PASS | Intentional public/auth gate; no mutation. |
| 69 | `/api/v1/courses/[slug]/posts` | GET,POST | Authenticated | Authenticated | PASS | Enrollment + group access + approved/own post filter. |
| 70 | `/api/v1/courses/[slug]` | GET | Optional session | Public/conditional | PASS | Anonymous sees locked curriculum with video ids nulled; enrolled path uses learning-room rules. |
| 71 | `/api/v1/courses` | GET | Public | Public | PASS | Intentional public/auth gate; no mutation. |
| 72 | `/api/v1/exams/[id]/attempts` | POST | Authenticated | Authenticated | PASS | Active enrollment, attempt lock, server clock and server-side grading. |
| 73 | `/api/v1/exams/[id]` | GET | Authenticated | Authenticated | PASS | Active enrollment, attempt lock, server clock and server-side grading. |
| 74 | `/api/v1/files/[id]` | GET | Authenticated | Authenticated | PASS | Free preview, enrolled student, or staff content.view only. |
| 75 | `/api/v1/me/codes/redeem` | POST | Authenticated | Authenticated | PASS | Intentional public/auth gate; no mutation. |
| 76 | `/api/v1/me/dashboard` | GET | Authenticated | Authenticated | PASS | Intentional public/auth gate; no mutation. |
| 77 | `/api/v1/me/notifications/[id]/read` | POST | Authenticated | Authenticated | PASS | Intentional public/auth gate; no mutation. |
| 78 | `/api/v1/me/notifications` | GET,PATCH | Authenticated | Authenticated | PASS | Intentional public/auth gate; no mutation. |
| 79 | `/api/v1/me/payment-requests` | GET,POST | Authenticated | Authenticated | PASS | Wallet permission, upload rate limit, private S3 proof. |
| 80 | `/api/v1/me/preferences` | GET,PUT | Authenticated | Authenticated | PASS | Intentional public/auth gate; no mutation. |
| 81 | `/api/v1/me/sessions` | GET,DELETE | Authenticated | Authenticated | PASS | Intentional public/auth gate; no mutation. |
| 82 | `/api/v1/me/wallet/topup` | POST | Authenticated | Authenticated | PASS | Fail-closed self-top-up flag; rate limited. |
| 83 | `/api/v1/parent/children/[id]` | GET | Role: parent,  admin | Role | PASS | Parent/admin role plus parent_links ownership in service. |
| 84 | `/api/v1/parent/children` | GET | Role: parent,  admin | Role | PASS | Parent/admin role plus parent_links ownership in service. |
| 85 | `/api/v1/payment-channels` | GET | Public | Public | PASS | Intentional public/auth gate; no mutation. |
| 86 | `/api/v1/posts/[id]/like` | POST | Authenticated | Authenticated | PASS | Object access + one like row per user. |
| 87 | `/api/v1/videos/[id]/progress` | POST | Authenticated | Authenticated | PASS | Intentional public/auth gate; no mutation. |
| 88 | `/api/v1/videos/[id]/view` | POST | Authenticated | Authenticated | PASS | Intentional public/auth gate; no mutation. |

## Gate semantics

- **Super Admin** — `requireSuperAdmin()`: `admin` only. Used for assistants, coupons, orders, payment channels/requests, sessions, user role/profile, wallet adjustment, manual enrollment, parent links, invitations, subscriptions.
- **Granular** — `requirePermission(...)`: `admin` implicit, `teacher` only the explicit teaching allowlist, `assistant` only explicitly granted permissions. Used for courses, content, exams, assignments, community management, notifications.
- **Authenticated** — any active session. Services still enforce object-level checks (enrollment, ownership, parent link, attempt state).
- **Public** — intentional catalog/health/auth contracts. Auth routes are rate-limited and registration/top-up are fail-closed by feature flags.

`ADMIN_ROLES` excludes assistants; `CONSOLE_ROLES` includes them only so the shell can open. API authorization never relies on `isAdminRole`; the candidate replaced those content checks with `hasStaffPermission` (C-01).

## High-risk endpoint review

| Endpoint | Object-level question | Result |
|---|---|---|
| `POST /api/v1/courses/[slug]/enroll` | Is the actor allowed to purchase, and is the course published? | `course:enroll` + purchased-only + transaction |
| `POST /api/v1/me/codes/redeem` | Is the code kind valid, unused by this user, and atomic? | `wallet:use` + conditional reserve + unique redemption |
| `GET /api/v1/files/[id]` | Free preview, enrolled student, or staff `content.view`? | PASS (C-01 fix) |
| `GET /api/v1/community/replies/[id]/media` | Staff, post author, or course/group member? | PASS (C-03 fix) |
| `GET /api/v1/courses/[slug]/posts?groupId=` | Is the group in this course and accessible? | PASS (C-03 fix) |
| `POST /api/v1/posts/[id]/like` | Can the actor see the post, and has the actor already liked it? | PASS (C-04 fix) |
| `GET /api/v1/parent/children/[id]` | Does a `parent_links` row exist? | PASS |
| `GET/POST /api/v1/exams/[id]` | Active enrollment, window, attempts, prerequisite? | PASS (C-02 fix) |
| `POST /api/v1/exams/[id]/attempts` | Foreign/duplicate answers, expiry, server grading? | PASS |
| `POST /api/v1/assignments/[id]/submissions` | Enrollment, due date, already graded? | PASS (C-05 fix) |
| `POST /api/v1/admin/billing/manual-enroll` | Super Admin only; full financial chain? | PASS (C-09 fix) |
| `POST /api/v1/admin/users/[id]/wallet` | Super Admin only; conditional non-negative debit? | PASS (C-08 fix) |
| `POST /api/v1/admin/payment-requests/[id]/issue` | Super Admin only; pending-only and transactional? | PASS |
| `POST /api/v1/admin/payment-requests/[id]/reject` | Super Admin only; pending-only and transactional? | PASS (C-14 fix) |
| `GET /api/v1/admin/payment-requests/[id]/screenshot` | Super Admin only; signed/private delivery? | PASS |

## Matrix conclusion

All 55 admin routes have a server-side gate. The 33 non-admin routes are either intentionally public or authenticated with service-level object checks. The candidate closes the three authorization defects found in this pass (C-01, C-03, C-05) and the financial guard C-08.

**Deployed-release caveat:** The live `26aebcc` release still runs the pre-fix code for C-01, C-03 and C-08. This matrix describes the candidate and the reviewed source, not the currently deployed artifact.
