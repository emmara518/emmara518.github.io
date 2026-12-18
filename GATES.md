# Gates: critical batch — paid access, manual money, receipts, confirms, routes

OWNS: src/**, scripts/gates/**, tests/**

Scope: A paid student reaches their course room, every manual money action is guarded and auditable, a top-up approval actually submits, destructive actions confirm in the app's own modal, and old notification links redirect.

- [ ] G1: A student with an active subscription opens the course room instead of a paywall, and a draft course says so in words rather than 404.
  CHECK: node scripts/gates/access.mjs
  EXPECT: access verification passed

- [ ] G2: Manual enrollment refuses a second active subscription for the same student and course.
  CHECK: node scripts/gates/manual-enroll-duplicate.mjs
  EXPECT: duplicate enrollment refused

- [ ] G3: Manual enrollment warns when the collected amount differs from the course price, and writes an audit row naming student, course, amount and reason.
  CHECK: node scripts/gates/manual-enroll-amount.mjs
  EXPECT: amount mismatch flagged and audited

- [ ] G4: The wallet-adjustment form requires a reason, rejects zero/negative/non-numeric amounts, notifies the student, and the statement total equals the wallet balance.
  CHECK: node scripts/gates/wallet-adjust.mjs
  EXPECT: wallet adjustment guarded and consistent

- [ ] G5: Approving a top-up request sends the amount that is on screen, without the admin retyping it.
  CHECK: node scripts/gates/topup-approval.mjs
  EXPECT: top-up approval submitted

- [ ] G6: Subscription cancellation and the four other destructive actions open the in-app confirmation naming the student and course, not window.confirm.
  CHECK: node scripts/gates/confirm-modals.mjs
  EXPECT: in-app confirmations verified

- [ ] G7: /dashboard/notifications returns a redirect to /notifications, not the not-found page.
  CHECK: node scripts/gates/route-redirects.mjs
  EXPECT: legacy notification route redirects

- [ ] G8: The full gate suite and the existing matrices still pass after the batch.
  CHECK: node scripts/gates/regression.mjs
  EXPECT: regression suite passed

- [ ] G9: Two concurrent enrollments from a wallet that covers exactly one course: one succeeds, one is refused, and the balance never goes negative.
  CHECK: node scripts/gates/double-charge.mjs
  EXPECT: double charge verification passed

## Batch 2 — subscription content, typography, mobile

OWNS: src/app/api/v1/courses/**, src/app/courses/**, src/lib/storage.ts, src/app/globals.css, src/app/layout.tsx, src/components/**, scripts/gates/**, tests/**

- [ ] G10: No subscription content reaches a non-subscriber: the public course API and page carry no locked lesson text and no youtube id, the paid-content route answers 401 to a guest and 403 to a signed-in student without a subscription, a non-subscriber's learning-room payload carries no locked youtube id, the gated file route refuses them, and public/ holds no booklet.
  CHECK: node scripts/gates/paywall.mjs
  EXPECT: paywall verification passed

- [ ] G11: Every text node on the home page, the catalog and the login screen renders in the brand face — getComputedStyle().fontFamily for the first 20 text-bearing elements per page contains no serif default, and the Cairo face reports loaded.
  CHECK: node scripts/gates/typography.mjs
  EXPECT: typography verification passed

- [ ] G12: Both self-moving home banners have a visible pause control that stops every track, reports aria-pressed, resumes on a second click, and is at least 44x44 at 390px (WCAG 2.2.2).
  CHECK: node scripts/gates/motion.mjs
  EXPECT: motion verification passed

- [ ] G13: A parent account cannot be opened from a guardian mobile number alone: right number + wrong code and wrong number + right code both answer 403 INVALID_INVITE, the correct pair links exactly that student, a regenerated code kills the old one, an unlinked child id is refused, and repeated attempts hit 429.
  CHECK: node scripts/gates/parent-invite.mjs
  EXPECT: parent invite verification passed

- [ ] G14: Deleting an exam archives it — the row and its attempts survive and it leaves the students' view; a purge without the attempt count is refused with 409 EXAM_HAS_ATTEMPTS; a purge with the count goes through.
  CHECK: node scripts/gates/exam-archive.mjs
  EXPECT: exam archive verification passed

- [ ] G15: Enrolling takes an explicit confirmation: the first click opens a dialog and sends no request, the dialog names the course, the total and the balance after, a valid coupon changes the price on the button before checkout, and only the confirm button fires POST /enroll.
  CHECK: node scripts/gates/enroll-confirm.mjs
  EXPECT: enroll confirmation verification passed

- [ ] G16: An exam availability window entered in the admin form is accepted: the raw datetime-local string still fails the contract with 422, the Cairo-converted instant is created, and the stored value is that same instant.
  CHECK: node scripts/gates/exam-window.mjs
  EXPECT: exam window verification passed

- [ ] G17: An exam attempt has a server-side start and deadline: starting writes startedAt on the server, a second start resumes the same attempt and the same deadline, an open attempt does not count against maxAttempts, a draft answer can be saved on it, submitting closes it, and a submitted attempt refuses further draft saves.
  CHECK: node scripts/gates/attempt-lifecycle.mjs
  EXPECT: attempt lifecycle verification passed

- [ ] G18: The exam room keeps the clock and the answers across a reload: the room opens on a start screen when nothing is in progress, the clock counts down from the server deadline, and a reload neither resets the clock nor loses the answer.
  CHECK: node scripts/gates/exam-room.mjs
  EXPECT: exam room verification passed

- [ ] G19: The exam room reads right: a Latin equation inside an Arabic prompt is isolated (direction ltr, unicode-bidi isolate) and renders in source order; the sticky header pins flush under the 52px topbar and collapses to one row at 390px with no horizontal overflow; an exam whose attempts are used up shows the score, the answer review, a way back to the exams and a way to the teacher instead of «الاختبار غير متاح».
  CHECK: node scripts/gates/exam-room-polish.mjs
  EXPECT: exam room polish verification passed

- [ ] G20: An attempt whose clock ran out while the student was away is closed by the server, not left open forever: an attempt inside its time is resumed with the same id, a backdated attempt is closed as autoSubmitted at exactly startedAt + durationMin, pressing ابدأ then opens a new attempt that can save a draft and be submitted and graded, and a capped exam answers 403 ATTEMPTS_EXHAUSTED once the dead attempt is closed. Runs against the real embedded database (backdates started_at, then reads the row back).
  CHECK: node scripts/gates/exam-dead-attempt.mjs
  EXPECT: dead attempt verification passed

- [ ] G24: The public homepage has one header at 390px, and «دخول الطالب» can be pressed: the fixed site header is no longer baked into the homepage's static HTML, the page's own bar paints above everything, the login link is the top element at its centre and opens /login, and other public pages still show the site header.
  CHECK: node scripts/gates/mobile-header.mjs
  EXPECT: mobile header verification passed
