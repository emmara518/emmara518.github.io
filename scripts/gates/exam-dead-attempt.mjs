/**
 * G20 — an attempt whose clock ran out while the student was away.
 *
 * A student who closed the tab mid-exam left `submitted_at = null` forever:
 *   · startAttempt handed the dead attempt back as `resumed: true` with a
 *     deadline in the past,
 *   · submitAttempt and saveAttemptAnswers refused it with 403 EXAM_TIME_UP,
 *   · so there was no way to hand in and no way to sit the exam again.
 *
 * This gate runs against a real PGlite store, not a mock: it starts an attempt
 * over HTTP, backdates `started_at` in the database while the app is stopped,
 * then drives the app again and checks the row the server closed.
 */
import { execSync, spawn } from "node:child_process";
import fs from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const BASE = process.env.BASE || "http://localhost:3000";
const DATA_DIR = process.env.PGLITE_DATA_DIR || "./data/pglite";
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "admin";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "Adm1nDros!2026";
const STUDENT_EMAIL = process.env.DEMO_STUDENT || "student@dros-math.com";
const STUDENT_PASSWORD = process.env.DEMO_USER_PASSWORD || "DemoDros!2026";
const DURATION_MIN = 5;
const BACKDATE_MIN = 10;

let fail = 0;
const check = (name, ok, detail) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? " — " + detail : ""}`);
  if (!ok) fail++;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cookieOf = (res) =>
  (res.headers.getSetCookie?.() || []).find((c) => c.startsWith("dros_session="))?.split(";")[0];

const stopServer = async () => {
  for (const pattern of ["next dev", "next-server"]) {
    try {
      execSync(`pkill -f '${pattern}'`);
    } catch {
      /* nothing running */
    }
  }
  /* pkill only sends the signal: the process keeps writing to the embedded
     database for a moment after the port closes. Wait for it to actually exit. */
  for (let i = 0; i < 30; i++) {
    try {
      execSync("pgrep -f 'next dev|next-server'");
    } catch {
      break;
    }
    await sleep(1000);
  }
  await sleep(3000);
};
/** The app must be fully gone before PGlite is opened: a live handle corrupts it. */
const waitDown = async () => {
  for (let i = 0; i < 40; i++) {
    try {
      await fetch(BASE + "/api/v1/courses", { cache: "no-store", signal: AbortSignal.timeout(1500) });
    } catch {
      return true;
    }
    await sleep(1000);
  }
  return false;
};
const openDb = async () => {
  for (let i = 0; i < 4; i++) {
    try {
      const db = new PGlite(DATA_DIR);
      await db.query("select 1");
      return db;
    } catch {
      await sleep(2500);
    }
  }
  throw new Error("the embedded database could not be opened");
};
const waitUp = async () => {
  for (let i = 0; i < 120; i++) {
    try {
      const res = await fetch(BASE + "/api/v1/courses", { cache: "no-store" });
      if (res.ok) return true;
    } catch {
      /* not up yet */
    }
    await sleep(1000);
  }
  return false;
};
/* Boot the built app when a build exists (about 1.5s instead of a dev-server
   compile), so this gate fits inside one agent run; fall back to dev otherwise. */
const startServer = async () => {
  const log = fs.openSync("/tmp/gate-g20-dev.log", "a");
  const built = fs.existsSync(".next/BUILD_ID");
  const cmd = built ? "npx" : "npm";
  const args = built ? ["next", "start", "-p", "3000", "-H", "0.0.0.0"] : ["run", "dev"];
  spawn(cmd, args, { detached: true, stdio: ["ignore", log, log] }).unref();
  return waitUp();
};

const post = (path, body, cookie, method = "POST") =>
  fetch(BASE + path, {
    method,
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

const up = await startServer();
check("the app is up", up);
if (!up) {
  console.log(`dead attempt verification failed (${fail})`);
  process.exit(1);
}

/* ── fixtures ── */
const admin = cookieOf(await post("/api/v1/auth/login", { email: ADMIN_EMAIL, password: ADMIN_PASSWORD }));
const student = cookieOf(await post("/api/v1/auth/login", { email: STUDENT_EMAIL, password: STUDENT_PASSWORD }));
check("admin and test student can sign in", Boolean(admin && student));

const dash = await (await fetch(BASE + "/api/v1/me/dashboard", { headers: { cookie: student } })).json();
const slugs = (dash?.data?.enrollments ?? []).map((e) => e.slug);
const catalog = await (await fetch(BASE + "/api/v1/courses")).json();
const course = (catalog?.data?.courses ?? []).find((c) => slugs.includes(c.slug));
check("the student is enrolled in a course", Boolean(course), course?.slug ?? slugs.join(","));

const bank = await (await fetch(BASE + "/api/v1/admin/questions", { headers: { cookie: admin } })).json();
const subjectId = (bank?.data?.questions ?? [])[0]?.subjectId;
const stamp = Date.now();
const qRes = await post(
  "/api/v1/admin/questions",
  {
    subjectId,
    courseId: course.id,
    topic: "GATE-DEAD-ATTEMPT",
    prompt: "اختر الإجابة الصحيحة: 2 + 2 =",
    options: ["4", "5", "6", "7"],
    correctIndex: 0,
    explanation: "2 + 2 = 4",
    marks: 1,
    difficulty: 1,
  },
  admin,
);
const questionId = (await qRes.json().catch(() => ({})))?.data?.id;
check("the fixture question exists", Boolean(questionId), String(qRes.status));

const createExam = async (title, extra) => {
  const body = await (
    await post(
      "/api/v1/admin/exams",
      { courseId: course.id, title, durationMin: DURATION_MIN, isPublished: false, showResultsImmediately: true, ...extra },
      admin,
    )
  )
    .json()
    .catch(() => ({}));
  const id = body?.data?.exam?.id ?? body?.data?.id;
  if (id) await post(`/api/v1/admin/exams/${id}/questions`, { questionIds: [questionId] }, admin);
  /* The API refuses to publish an empty exam (422 EXAM_HAS_NO_QUESTIONS), so the
     draft is published only after the question is attached. */
  if (id) await post(`/api/v1/admin/exams/${id}`, { isPublished: true }, admin, "PATCH");
  return id;
};
const openExamId = await createExam(`GATE-DEAD-OPEN-${stamp}`, {});
const cappedExamId = await createExam(`GATE-DEAD-CAPPED-${stamp}`, { maxAttempts: 1 });
check("both fixture exams exist", Boolean(openExamId && cappedExamId), `${openExamId} / ${cappedExamId}`);

/** Dev mode drops the socket while a route compiles; retry instead of failing the gate. */
const retry = async (fn, attempts = 4) => {
  let lastError;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      await sleep(2500);
    }
  }
  throw lastError;
};
const startJson = async (examId) => {
  const res = await retry(() => post(`/api/v1/exams/${examId}/attempts/start`, {}, student));
  const body = await res.json().catch(() => ({}));
  return { status: res.status, attempt: body?.data?.attempt, resumed: body?.data?.resumed, code: body?.error?.code };
};

/* ── case A: an attempt that is still inside its time is resumed, same id ── */
const first = await startJson(openExamId);
check("a fresh attempt starts", first.status === 201 && Boolean(first.attempt?.id), String(first.status));
const resumed = await startJson(openExamId);
check(
  "an attempt inside its time is resumed with the same id",
  resumed.resumed === true && resumed.attempt?.id === first.attempt?.id,
  `${first.attempt?.id} -> ${resumed.attempt?.id} (resumed=${resumed.resumed})`,
);

const cappedFirst = await startJson(cappedExamId);
check("the capped exam's first attempt starts", cappedFirst.status === 201, String(cappedFirst.status));

/* ── age both attempts past their deadline while the app is stopped ── */
await stopServer();
check("the app is fully stopped before the backdate", await waitDown());
const aged = { openAttemptId: first.attempt?.id, cappedAttemptId: cappedFirst.attempt?.id };
{
  const db = await openDb();
  try {
    const ids = [aged.openAttemptId, aged.cappedAttemptId].filter(Boolean);
    await db.query(
      `update exam_attempts set started_at = now() - interval '${BACKDATE_MIN} minutes' where id = any($1::uuid[])`,
      [ids],
    );
    /* Flush the write-ahead log before closing: an unflushed WAL left the next
       boot to replay it and the page worker aborted the embedded engine. */
    await db.query("CHECKPOINT");
  } finally {
    await db.close();
  }
}
const restarted = await startServer();
check("the app comes back up after the backdate", restarted);

/* ── case B: the server no longer offers the dead attempt ── */
/* getExamRoom is what decides whether the room shows a timer or the start
   screen; startAttempt goes through it, so `resumed: false` plus a new id is
   the same fact the page renders, read without a page compile. */
const reopened = await startJson(openExamId);
check(
  "pressing ابدأ opens a NEW attempt instead of handing back the dead one",
  reopened.status === 201 && reopened.resumed === false && reopened.attempt?.id !== aged.openAttemptId,
  `status=${reopened.status} resumed=${reopened.resumed} id=${reopened.attempt?.id}`,
);

const newAttemptId = reopened.attempt?.id;
const saved = await retry(() =>
  post(
    `/api/v1/exams/${openExamId}/attempts/${newAttemptId}/answers`,
    { answers: [{ questionId, choiceIndex: 0 }] },
    student,
    "PATCH",
  ),
);
check("the new attempt accepts a draft save", saved.status === 200, String(saved.status));

const submitted = await retry(() =>
  post(`/api/v1/exams/${openExamId}/attempts`, { attemptId: newAttemptId, answers: [{ questionId, choiceIndex: 0 }] }, student),
);
const submittedBody = await submitted.json().catch(() => ({}));
check(
  "the new attempt can be submitted and graded",
  submitted.status === 200 || submitted.status === 201,
  `status=${submitted.status} score=${submittedBody?.data?.score}/${submittedBody?.data?.totalMarks}`,
);

/* ── case C: closing the dead attempt still enforces maxAttempts ── */
const cappedAgain = await startJson(cappedExamId);
check(
  "a capped exam refuses a new attempt once the dead one is closed",
  cappedAgain.status === 403 && cappedAgain.code === "ATTEMPTS_EXHAUSTED",
  `status=${cappedAgain.status} code=${cappedAgain.code}`,
);

/* ── the rows the server wrote, read straight from the database ── */
await stopServer();
check("the app is fully stopped before reading the rows", await waitDown());
{
  const db = await openDb();
  try {
    const rows = await db.query(
      `select id, started_at, submitted_at, auto_submitted,
              extract(epoch from (submitted_at - started_at))::int as seconds
         from exam_attempts where id = any($1::uuid[])`,
      [[aged.openAttemptId, aged.cappedAttemptId]],
    );
    const byId = new Map(rows.rows.map((r) => [r.id, r]));
    const dead = byId.get(aged.openAttemptId);
    check("the dead attempt is closed on the server", Boolean(dead?.submitted_at), String(dead?.submitted_at));
    check("it is flagged as auto-submitted", dead?.auto_submitted === true, String(dead?.auto_submitted));
    check(
      "it was closed at the moment the time ran out, not when the student came back",
      dead?.seconds === DURATION_MIN * 60,
      `${dead?.seconds}s (expected ${DURATION_MIN * 60}s)`,
    );
    const capped = byId.get(aged.cappedAttemptId);
    check("the capped exam's dead attempt is closed too", Boolean(capped?.submitted_at), String(capped?.submitted_at));

    /* cleanup: the fixture exam/question rows this gate created */
    for (const examId of [openExamId, cappedExamId]) {
      if (!examId) continue;
      await db.query(`delete from exam_attempts where exam_id = $1`, [examId]);
      await db.query(`delete from exam_questions where exam_id = $1`, [examId]);
      await db.query(`delete from exams where id = $1`, [examId]);
    }
    if (questionId) await db.query(`delete from question_bank where id = $1`, [questionId]);
  } finally {
    await db.close();
  }
}

console.log(fail === 0 ? "dead attempt verification passed" : `dead attempt verification failed (${fail})`);
process.exit(fail === 0 ? 0 : 1);
