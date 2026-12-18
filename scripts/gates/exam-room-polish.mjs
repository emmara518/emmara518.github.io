/**
 * G19 — the exam room after the audit: equation order, the sticky header, and
 * the screen a student sees once their attempts are used up.
 *
 * Three defects, one page:
 *  1. «حل المعادلة: 2x + 3 = 11» is an RTL paragraph, so the equation was laid
 *     out mirrored («11 = 3 + 2x»). Latin/math runs are isolated LTR now.
 *  2. The sticky header sat at top-20 while the topbar is 52px, leaving a 28px
 *     band of content showing through, and on a 390px viewport it wrapped to
 *     three rows (142px tall) over the first question.
 *  3. With maxAttempts reached, getExamRoom threw and the student got
 *     «الاختبار غير متاح» with no score, no review, no way to reach the teacher.
 *
 * Both directions are asserted: the fixed states, plus the room still starting
 * and the intro screen still appearing for an exam that has attempts left.
 */
import { withPage } from "./lib/browser.mjs";

const BASE = process.env.BASE || "http://localhost:3000";
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "admin";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "Adm1nDros!2026";
const STUDENT_EMAIL = process.env.DEMO_STUDENT || "student@dros-math.com";
const STUDENT_PASSWORD = process.env.DEMO_USER_PASSWORD || "DemoDros!2026";

let fail = 0;
const check = (name, ok, detail) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? " — " + detail : ""}`);
  if (!ok) fail++;
};
const cookieOf = (res) =>
  (res.headers.getSetCookie?.() || []).find((c) => c.startsWith("dros_session="))?.split(";")[0];
const post = (path, body, cookie, method = "POST") =>
  fetch(BASE + path, {
    method,
    headers: { "content-type": "application/json", cookie },
    body: body ? JSON.stringify(body) : undefined,
  });

/* ── fixtures: one question with a Latin equation, two exams on the student's course ── */
const admin = cookieOf(
  await post("/api/v1/auth/login", { email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
);
check("an admin can sign in", Boolean(admin), admin ? "session" : "no session");

const student = cookieOf(
  await post("/api/v1/auth/login", { email: STUDENT_EMAIL, password: STUDENT_PASSWORD }),
);
check("the test student can sign in", Boolean(student), student ? "session" : "no session");

const dash = await (await fetch(BASE + "/api/v1/me/dashboard", { headers: { cookie: student } })).json();
const slugs = (dash?.data?.enrollments ?? []).map((e) => e.slug);
const catalog = await (await fetch(BASE + "/api/v1/courses")).json();
const course = (catalog?.data?.courses ?? []).find((c) => slugs.includes(c.slug));
check("the student is enrolled in a course", Boolean(course), course?.slug ?? slugs.join(","));

const bank = await (await fetch(BASE + "/api/v1/admin/questions", { headers: { cookie: admin } })).json();
const subjectId = (bank?.data?.questions ?? [])[0]?.subjectId;
check("the question bank exposes a subject to file the fixture under", Boolean(subjectId), String(subjectId));

const stamp = Date.now();
const qRes = await post(
  "/api/v1/admin/questions",
  {
    subjectId,
    courseId: course.id,
    topic: "GATE-EQUATION",
    prompt: "حل المعادلة: 2x + 3 = 11",
    options: ["x = 4", "x = 7", "x = 2", "x = 5"],
    correctIndex: 0,
    explanation: "2x = 8 ⇒ x = 4",
    marks: 1,
    difficulty: 1,
  },
  admin,
);
const qBody = await qRes.json().catch(() => ({}));
const questionId = qBody?.data?.id;
check("a question with a Latin equation is created", Boolean(questionId), String(qRes.status));

/* An exam cannot be created already published: the API refuses an empty paper
   with 422 EXAM_HAS_NO_QUESTIONS (a student would sit in front of no questions
   with a running clock). Create the draft, attach the questions, then publish. */
const createExam = async (title, extra, questionIds = [questionId]) => {
  const res = await post(
    "/api/v1/admin/exams",
    { courseId: course.id, title, durationMin: 10, isPublished: false, showResultsImmediately: true, ...extra },
    admin,
  );
  const body = await res.json().catch(() => ({}));
  const id = body?.data?.exam?.id ?? body?.data?.id;
  if (!id) return id;
  await post(`/api/v1/admin/exams/${id}/questions`, { questionIds }, admin);
  const published = await post(`/api/v1/admin/exams/${id}`, { isPublished: true }, admin, "PATCH");
  if (!published.ok) console.log(`info  publishing ${title} answered ${published.status}`);
  return id;
};

/* The room must be taller than the 1000px viewport, otherwise the page cannot
   scroll and the sticky-header assertion below has nothing to measure. One
   question gave a ~700px page: the check read the at-rest 76px and failed. */
const fillerIds = [];
for (let i = 1; i <= 5; i++) {
  const res = await post(
    "/api/v1/admin/questions",
    {
      subjectId,
      courseId: course.id,
      topic: "GATE-FILLER",
      prompt: `سؤال تدريبي ${i}: ما ناتج ${i} + ${i}؟`,
      options: [String(i * 2), String(i * 2 + 1), String(i), String(i * 3)],
      correctIndex: 0,
      explanation: `${i} + ${i} = ${i * 2}`,
      marks: 1,
      difficulty: 1,
    },
    admin,
  );
  const body = await res.json().catch(() => ({}));
  const fid = body?.data?.id;
  if (fid) fillerIds.push(fid);
}
check("filler questions exist so the room scrolls", fillerIds.length === 5, `${fillerIds.length}/5`);

const roomExamId = await createExam(`GATE-POLISH-ROOM-${stamp}`, {}, [questionId, ...fillerIds]);
const singleExamId = await createExam(`GATE-POLISH-SINGLE-${stamp}`, { maxAttempts: 1 });
check("both fixture exams exist", Boolean(roomExamId && singleExamId), `${roomExamId} / ${singleExamId}`);

const cleanup = async () => {
  for (const id of [roomExamId, singleExamId]) {
    if (id) await fetch(`${BASE}/api/v1/admin/exams/${id}/delete`, { method: "DELETE", headers: { cookie: admin } });
  }
  for (const qid of [questionId, ...fillerIds]) {
    if (qid) {
      await fetch(`${BASE}/api/v1/admin/questions/${qid}`, { method: "DELETE", headers: { cookie: admin } });
    }
  }
};

if (!roomExamId || !singleExamId) {
  await cleanup();
  console.log(`exam room polish verification failed (${fail})`);
  process.exit(1);
}

const clickText = (page, text) =>
  page.evaluate((t) => {
    const b = [...document.querySelectorAll("button")].find((x) => x.textContent.includes(t));
    b?.click();
    return Boolean(b);
  }, text);

/** The start button is client-side: wait for hydration, then retry until the room renders. */
const startExam = async (page) => {
  for (let i = 0; i < 8; i++) {
    await new Promise((r) => setTimeout(r, 1200));
    if (!(await clickText(page, "ابدأ الامتحان"))) continue;
    const running = await page
      .waitForSelector('[role="radio"]', { timeout: 8000 })
      .then(() => true)
      .catch(() => false);
    if (running) {
      await new Promise((r) => setTimeout(r, 800));
      return true;
    }
  }
  return false;
};

try {
  await withPage(
    async (page) => {
      await page.goto(BASE + "/login", { waitUntil: "domcontentloaded", timeout: 60000 });
      await page.type('input[type="email"], input[autocomplete="username"]', STUDENT_EMAIL);
      await page.type('input[type="password"]', STUDENT_PASSWORD);
      await Promise.all([
        page.waitForNavigation({ waitUntil: "networkidle2", timeout: 60000 }).catch(() => {}),
        page.click('button[type="submit"]'),
      ]);

      /* ── the room: intro first (the screen that must keep working) ── */
      await page.goto(`${BASE}/dashboard/exams/${roomExamId}`, { waitUntil: "domcontentloaded", timeout: 60000 });
      await page.waitForFunction(() => document.body.innerText.includes("ابدأ"), { timeout: 20000 }).catch(() => {});
      const introText = await page.evaluate(() => document.body.innerText);
      check("the intro screen still appears for an exam with attempts left", /ابدأ الامتحان/.test(introText));

      const started = await startExam(page);
      check("the room starts", started);

      /* ── 1. the equation is isolated and reads left to right ── */
      const equation = await page.evaluate(() => {
        const run = [...document.querySelectorAll(".math-run")].find((n) => n.textContent.includes("2x + 3 = 11"));
        if (!run) return null;
        const cs = getComputedStyle(run);
        const range = document.createRange();
        range.selectNodeContents(run);
        const rects = [...range.getClientRects()];
        const first = rects[0];
        const last = rects[rects.length - 1];
        const node = run.firstChild;
        const firstChar = document.createRange();
        firstChar.setStart(node, 0);
        firstChar.setEnd(node, 1);
        const lastChar = document.createRange();
        lastChar.setStart(node, node.textContent.length - 1);
        lastChar.setEnd(node, node.textContent.length);
        return {
          text: run.textContent,
          direction: cs.direction,
          bidi: cs.unicodeBidi,
          firstX: Math.round(firstChar.getBoundingClientRect().left),
          lastX: Math.round(lastChar.getBoundingClientRect().left),
          lines: rects.length,
          first: Math.round(first?.top ?? 0),
          last: Math.round(last?.top ?? 0),
        };
      });
      check("the equation is wrapped in its own LTR run", Boolean(equation), equation ? equation.text : "no .math-run");
      check(
        "the equation run is direction:ltr with unicode-bidi:isolate",
        equation?.direction === "ltr" && equation?.bidi === "isolate",
        `${equation?.direction} / ${equation?.bidi}`,
      );
      check(
        "the equation renders in source order (first character left of the last)",
        equation !== null && equation.firstX < equation.lastX,
        `first char x=${equation?.firstX} last char x=${equation?.lastX}`,
      );

      /* ── 2. the sticky header sits flush under the topbar and stays one row on mobile ── */
      const geometry = async () =>
        page.evaluate(() => {
          const header = document.querySelector("main .sticky");
          const topbar = document.querySelector("header");
          const h = header?.getBoundingClientRect();
          const t = topbar?.getBoundingClientRect();
          return {
            headerTop: Math.round(h?.top ?? -1),
            headerHeight: Math.round(h?.height ?? -1),
            topbarHeight: Math.round(t?.height ?? -1),
          };
        });

      const atRest = await geometry();
      check(
        "at rest the header is in flow, below the topbar",
        atRest.headerTop >= atRest.topbarHeight,
        `headerTop=${atRest.headerTop} topbar=${atRest.topbarHeight}`,
      );

      await page.evaluate(() => window.scrollTo(0, 400));
      await new Promise((r) => setTimeout(r, 400));
      const scrolled = await geometry();
      check(
        "while scrolling the header stays pinned under the topbar",
        scrolled.headerTop === scrolled.topbarHeight,
        `headerTop=${scrolled.headerTop} topbar=${scrolled.topbarHeight}`,
      );

      await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
      await page.evaluate(() => window.scrollTo(0, 0));
      await new Promise((r) => setTimeout(r, 400));
      const mobile = await geometry();
      const subtitleHidden = await page.evaluate(() => {
        const sub = [...document.querySelectorAll("main .sticky p")].find((p) => p.textContent.includes("سؤال"));
        return sub ? getComputedStyle(sub).display === "none" : null;
      });
      check(
        "on a 390px viewport the header collapses to one row (was 142px, three rows)",
        mobile.headerHeight > 0 && mobile.headerHeight <= 100 && subtitleHidden !== false,
        `${mobile.headerHeight}px, subtitle hidden=${subtitleHidden}`,
      );
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check("the room does not overflow horizontally at 390px", overflow <= 0, `${overflow}px`);
      await page.setViewport({ width: 1280, height: 1000, deviceScaleFactor: 1 });

      /* ── 3. attempts used up shows the result, not a dead end ── */
      await page.goto(`${BASE}/dashboard/exams/${singleExamId}`, { waitUntil: "domcontentloaded", timeout: 60000 });
      const singleStarted = await startExam(page);
      check("the single-attempt exam starts", singleStarted);
      await page.evaluate(() => document.querySelector('[role="radio"]')?.click());
      await new Promise((r) => setTimeout(r, 1200));
      await clickText(page, "تسليم الاختبار");
      await new Promise((r) => setTimeout(r, 800));
      await clickText(page, "تأكيد التسليم");
      await new Promise((r) => setTimeout(r, 2500));

      await page.goto(`${BASE}/dashboard/exams/${singleExamId}`, { waitUntil: "domcontentloaded", timeout: 60000 });
      await new Promise((r) => setTimeout(r, 800));
      const exhausted = await page.evaluate(() => ({
        text: document.body.innerText,
        review: Boolean([...document.querySelectorAll("h2")].find((h) => h.textContent.includes("مراجعة الإجابات"))),
        teacher: [...document.querySelectorAll("a")].some((a) => a.textContent.includes("كلّم المستر")),
        back: [...document.querySelectorAll("a")].some((a) => a.textContent.includes("العودة للاختبارات")),
        mathRuns: document.querySelectorAll(".math-run").length,
      }));
      check(
        "an exhausted exam no longer says «الاختبار غير متاح»",
        !/الاختبار غير متاح/.test(exhausted.text),
        exhausted.text.split("\n").filter(Boolean).slice(0, 3).join(" | "),
      );
      check("the score is shown", /حصلت على/.test(exhausted.text), (exhausted.text.match(/حصلت على[^\n]*/) ?? [])[0]);
      check("the answer review is shown", exhausted.review);
      check("the student can reach the teacher", exhausted.teacher);
      check("the student can go back to the exams list", exhausted.back);
      check("the review also isolates equations", exhausted.mathRuns > 0, `${exhausted.mathRuns} runs`);
    },
    { width: 1280, height: 1000 },
  );
} finally {
  await cleanup();
}

console.log(fail === 0 ? "exam room polish verification passed" : `exam room polish verification failed (${fail})`);
process.exit(fail === 0 ? 0 : 1);
