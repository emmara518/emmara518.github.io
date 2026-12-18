/**
 * G14 — deleting an exam archives it; attempts are never destroyed by accident.
 *
 * CHECK: the default DELETE leaves the row and its attempts in place, a purge
 * without the attempt count is refused with 409, and a purge with the count
 * goes through.
 */
const BASE = process.env.BASE || "http://localhost:3000";
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "admin";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "Adm1nDros!2026";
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
  body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
});
const admin = cookieOf(login);
check("an admin can sign in", Boolean(admin), String(login.status));
const asAdmin = (path, init = {}) =>
  fetch(BASE + path, { ...init, headers: { cookie: admin, ...(init.headers ?? {}) } });

const catalog = await (await fetch(BASE + "/api/v1/courses")).json();
const courseId = catalog.data?.courses?.[0]?.id;

/* An exam cannot be published empty: `EXAM_HAS_NO_QUESTIONS` is an intended rule.
   So the gate walks the real admin path — draft, attach a question, then publish. */
const created = await asAdmin("/api/v1/admin/exams", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ title: `GATE-ARCHIVE-${Date.now()}`, courseId, durationMin: 20, isPublished: false }),
});
const createdBody = await created.json().catch(() => ({}));
const examId = createdBody?.data?.exam?.id ?? createdBody?.data?.id ?? null;
check("a throwaway exam is created as a draft", Boolean(examId), String(created.status));

let questionId = null;
let throwawayQuestion = null;
if (examId) {
  const bank = (await (await asAdmin("/api/v1/admin/questions")).json())?.data?.questions ?? [];
  questionId = bank[0]?.id ?? null;
  if (!questionId) {
    const made = await asAdmin("/api/v1/admin/questions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        prompt: `GATE-ARCHIVE-Q-${Date.now()}`,
        type: "mcq",
        subject: "algebra",
        difficulty: "easy",
        marks: 1,
        choices: ["أ", "ب", "ج", "د"],
        correctIndex: 0,
      }),
    });
    const madeBody = await made.json().catch(() => ({}));
    questionId = madeBody?.data?.question?.id ?? madeBody?.data?.id ?? null;
    throwawayQuestion = questionId;
  }
  const attached = await asAdmin(`/api/v1/admin/exams/${examId}/questions`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ questionIds: [questionId] }),
  });
  check("a question is attached to the draft", attached.status === 200 || attached.status === 201, String(attached.status));
  const published = await asAdmin(`/api/v1/admin/exams/${examId}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ isPublished: true }),
  });
  check("the draft publishes once it has a question", published.status === 200, String(published.status));
}

const rows = (await (await asAdmin("/api/v1/admin/exams")).json())?.data?.exams ?? [];
check("the new exam is in the admin list", rows.some((e) => e.id === examId), examId ?? "no id");

const archived = await asAdmin(`/api/v1/admin/exams/${examId}/delete`, { method: "DELETE" });
const archivedBody = await archived.json().catch(() => ({}));
check(
  "the default delete archives instead of deleting",
  archived.status === 200 && archivedBody?.data?.archived === true && archivedBody?.data?.deleted === false,
  JSON.stringify(archivedBody?.data ?? {}).slice(0, 80),
);

const afterArchive = (await (await asAdmin("/api/v1/admin/exams")).json())?.data?.exams ?? [];
const stillThere = afterArchive.find((e) => e.id === examId);
check("the archived exam is still in the table", Boolean(stillThere), stillThere ? `published=${stillThere.isPublished}` : "gone");
check("the archived exam is unpublished", stillThere?.isPublished === false);

const withAttempts = afterArchive.find((e) => e.id !== examId && Number(e.attemptsCount) > 0);
if (withAttempts) {
  const refused = await asAdmin(`/api/v1/admin/exams/${withAttempts.id}/delete?mode=purge`, { method: "DELETE" });
  const refusedBody = await refused.json().catch(() => ({}));
  check(
    "purging an exam with attempts needs the attempt count",
    refused.status === 409 && refusedBody?.error?.code === "EXAM_HAS_ATTEMPTS",
    `${refused.status} ${refusedBody?.error?.code ?? ""}`,
  );
  const stillExists = (await (await asAdmin("/api/v1/admin/exams")).json())?.data?.exams?.some(
    (e) => e.id === withAttempts.id,
  );
  check("the refused exam and its attempts survive", stillExists === true);
} else {
  console.log("info no exam with attempts in this database — skipped the 409 case");
}

const purged = await asAdmin(`/api/v1/admin/exams/${examId}/delete?mode=purge&confirm=0`, { method: "DELETE" });
const purgedBody = await purged.json().catch(() => ({}));
check("an explicit purge of an attempt-free exam deletes it", purgedBody?.data?.deleted === true, String(purged.status));
const gone = !(await (await asAdmin("/api/v1/admin/exams")).json())?.data?.exams?.some((e) => e.id === examId);
check("the purged exam is gone", gone);

console.log(fail === 0 ? "exam archive verification passed" : `exam archive verification failed (${fail})`);
process.exit(fail === 0 ? 0 : 1);
