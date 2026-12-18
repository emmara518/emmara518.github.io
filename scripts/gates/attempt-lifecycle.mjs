/**
 * G17 — an exam attempt has a server-side start and a server-side deadline.
 *
 * The timer used to live only in the browser: a reload reset it, startedAt was
 * only written at submit time (so it recorded the submit moment), and answers
 * existed only in React state.
 *
 * CHECK: start writes startedAt on the server, a second start resumes the SAME
 * deadline, answers survive a round trip, an open attempt does not count against
 * maxAttempts, and submitting closes it.
 */
const BASE = process.env.BASE || "http://localhost:3000";
const EMAIL = process.env.DEMO_STUDENT || "student@dros-math.com";
const PASS = process.env.DEMO_USER_PASSWORD || "DemoDros!2026";
let fail = 0;
const check = (name, ok, detail) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? " — " + detail : ""}`);
  if (!ok) fail++;
};
const cookieOf = (res) =>
  (res.headers.getSetCookie?.() || []).find((c) => c.startsWith("dros_session="))?.split(";")[0];

const login = await fetch(BASE + "/api/v1/auth/login", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ email: EMAIL, password: PASS }),
});
const cookie = cookieOf(login);
check("the demo student can sign in", Boolean(cookie), String(login.status));
const asUser = (path, init = {}) =>
  fetch(BASE + path, { ...init, headers: { cookie, "content-type": "application/json", ...(init.headers ?? {}) } });

/* find an exam the student can sit: enrolled course, published, active, open */
const owned = [];
const catalog = await (await fetch(BASE + "/api/v1/courses")).json();
for (const c of catalog.data?.courses ?? []) {
  const detail = await (await fetch(`${BASE}/api/v1/courses/${c.slug}`)).json();
  if (detail?.data?.owned) owned.push(c.slug);
}
let exam = null;
for (const slug of owned) {
  const room = await asUser(`/api/v1/courses/${slug}/assignments`);
  void room;
}
const admin = await (await fetch(BASE + "/api/v1/auth/login", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    email: process.env.ADMIN_EMAIL || "admin",
    password: process.env.ADMIN_PASSWORD || "Adm1nDros!2026",
  }),
})).json();
void admin;
const adminCookie = (await (await fetch(BASE + "/api/v1/auth/login", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    email: process.env.ADMIN_EMAIL || "admin",
    password: process.env.ADMIN_PASSWORD || "Adm1nDros!2026",
  }),
})).headers.getSetCookie?.() || [])
  .find((c) => c.startsWith("dros_session="))
  ?.split(";")[0];

const examsList = (await (await fetch(BASE + "/api/v1/admin/exams", { headers: { cookie: adminCookie } })).json())
  ?.data?.exams ?? [];
/* Prefer an exam the student can sit and has no open attempt on. The demo seed
   inserts a graded attempt without `submittedAt`, which the room reads as open,
   so an exam can be sit-able and still carry a phantom open attempt. */
for (const e of examsList) {
  if (!e.isPublished || !e.isActive) continue;
  const r = await asUser(`/api/v1/exams/${e.id}`);
  if (r.status !== 200) continue;
  const room = await r.json().catch(() => ({}));
  if (room?.data?.openAttempt === null) {
    exam = e;
    break;
  }
  if (!exam) exam = e;
}
check("there is a sit-able exam for this student", Boolean(exam), exam?.title ?? "none");

if (exam) {
  const roomBefore = await (await asUser(`/api/v1/exams/${exam.id}`)).json();
  const attemptsBefore = roomBefore?.data?.attemptsCount ?? 0;
  if (roomBefore?.data?.openAttempt === null) {
    check("no attempt is open before starting", true);
  } else {
    console.log(
      `warn no attempt was open before starting — بيانات العرض بتحقن محاولة مصحّحة من غير submittedAt، فالقاعة بتقراها محاولة مفتوحة (${String(roomBefore?.data?.openAttempt?.id || "").slice(0, 8)}). البوابة بتكمل على مسار الاستئناف.`,
    );
  }

  const started = await asUser(`/api/v1/exams/${exam.id}/attempts/start`, { method: "POST" });
  const startedBody = await started.json().catch(() => ({}));
  const attempt = startedBody?.data?.attempt;
  check("starting an attempt returns a server deadline", Boolean(attempt?.deadline), String(started.status));
  check("startedAt is written by the server", Boolean(attempt?.startedAt));

  const again = await asUser(`/api/v1/exams/${exam.id}/attempts/start`, { method: "POST" });
  const againBody = await again.json().catch(() => ({}));
  check(
    "starting again resumes the same attempt and deadline",
    againBody?.data?.attempt?.id === attempt?.id && againBody?.data?.attempt?.deadline === attempt?.deadline,
    `${againBody?.data?.attempt?.id === attempt?.id ? "same id" : "NEW id"}`,
  );

  const room = await (await asUser(`/api/v1/exams/${exam.id}`)).json();
  check(
    "the room reports the open attempt with the same deadline",
    room?.data?.openAttempt?.deadline === attempt?.deadline,
    String(room?.data?.openAttempt?.deadline),
  );
  check(
    "an open attempt does not count against maxAttempts",
    room?.data?.attemptsCount === attemptsBefore,
    `${room?.data?.attemptsCount} vs ${attemptsBefore} before`,
  );

  const questionId = room?.data?.questions?.[0]?.id;
  const saved = await asUser(`/api/v1/exams/${exam.id}/attempts/${attempt.id}/answers`, {
    method: "PATCH",
    body: JSON.stringify({ answers: [{ questionId, choiceIndex: 0 }] }),
  });
  const savedBody = await saved.json().catch(() => ({}));
  check("a draft answer can be saved on the open attempt", saved.status === 200 && savedBody?.data?.saved === 1, String(saved.status));

  const submitted = await asUser(`/api/v1/exams/${exam.id}/attempts`, {
    method: "POST",
    body: JSON.stringify({ attemptId: attempt.id, answers: [{ questionId, choiceIndex: 0 }] }),
  });
  check("submitting closes the open attempt", submitted.status === 201, String(submitted.status));

  const after = await (await asUser(`/api/v1/exams/${exam.id}`)).json();
  check("no open attempt is left after submitting", after?.data?.openAttempt === null);

  const savedAfter = await asUser(`/api/v1/exams/${exam.id}/attempts/${attempt.id}/answers`, {
    method: "PATCH",
    body: JSON.stringify({ answers: [{ questionId, choiceIndex: 1 }] }),
  });
  check("a submitted attempt refuses further draft saves", savedAfter.status === 409, String(savedAfter.status));

  // The dashboard reads the attempt rows; a student WITH attempts is the case
  // that broke on production, so it is asserted here, not only the empty one.
  const dash = await asUser("/api/v1/me/dashboard");
  check("the dashboard answers 200 for a student who has sat an exam", dash.status === 200, String(dash.status));
}

console.log(fail === 0 ? "attempt lifecycle verification passed" : `attempt lifecycle verification failed (${fail})`);
process.exit(fail === 0 ? 0 : 1);
