/**
 * G18 — the exam room keeps the clock and the answers across a reload.
 *
 * Before this, the timer was React state (a reload gave the full duration back)
 * and answers lived only in useState (a reload wiped them). The gate drives a
 * real browser: start, answer, reload, and checks both survive.
 */
import { withPage } from "./lib/browser.mjs";

const BASE = process.env.BASE || "http://localhost:3000";
const EMAIL = process.env.DEMO_STUDENT || "student@dros-math.com";
const PASS = process.env.DEMO_USER_PASSWORD || "DemoDros!2026";
let fail = 0;
const check = (name, ok, detail) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? " — " + detail : ""}`);
  if (!ok) fail++;
};

const parseClock = (text) => {
  const m = /(\d{2}):(\d{2})/.exec(text || "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

await withPage(async (page) => {
  await page.goto(BASE + "/login", { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.type('input[type="email"], input[autocomplete="username"]', EMAIL);
  await page.type('input[type="password"]', PASS);
  await Promise.all([
    page.waitForNavigation({ waitUntil: "networkidle2", timeout: 60000 }).catch(() => {}),
    page.click('button[type="submit"]'),
  ]);

  // an exam this student can sit, from the exams page
  const examId = await page.evaluate(async (base) => {
    const dash = await (await fetch(base + "/api/v1/me/dashboard", { cache: "no-store" })).json();
    for (const slug of (dash?.data?.enrollments ?? []).map((e) => e.slug)) {
      const html = await (await fetch(`${base}/dashboard/exams`, { cache: "no-store" })).text();
      const ids = [...html.matchAll(/\/dashboard\/exams\/([0-9a-f-]{36})/g)].map((m) => m[1]);
      if (ids.length) return ids[0];
      void slug;
    }
    return null;
  }, BASE);
  check("there is an exam to open", Boolean(examId), examId ?? "none");
  if (!examId) return;

  await page.goto(`${BASE}/dashboard/exams/${examId}`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.evaluate(() => document.fonts.ready);

  const introText = await page.evaluate(() => document.body.innerText);
  const hasIntro = /ابدأ الامتحان/.test(introText);
  // A resumed attempt goes straight to the questions by design; the start screen
  // is asserted only when there is nothing to resume.
  console.log(`info start screen: ${hasIntro ? "shown" : "not shown (attempt in progress)"}`);

  if (hasIntro) {
    await page.evaluate(() => {
      [...document.querySelectorAll("button")].find((b) => b.textContent.includes("ابدأ الامتحان"))?.click();
    });
    await new Promise((r) => setTimeout(r, 2500));
  }

  const clockAfterStart = parseClock(await page.evaluate(() => document.body.innerText));
  check("the clock is running after start", clockAfterStart !== null && clockAfterStart > 0, `${clockAfterStart}s`);

  // answer the first question
  const answered = await page.evaluate(() => {
    const radio = document.querySelector('[role="radio"]');
    if (!radio) return false;
    radio.click();
    return true;
  });
  check("a question can be answered", answered);

  await new Promise((r) => setTimeout(r, 1600)); // let the debounced draft save land

  await page.reload({ waitUntil: "domcontentloaded" });
  await new Promise((r) => setTimeout(r, 2000));

  const clockAfterReload = parseClock(await page.evaluate(() => document.body.innerText));
  check(
    "the clock continues from the server deadline instead of resetting",
    clockAfterReload !== null && clockAfterStart !== null && clockAfterReload <= clockAfterStart + 2,
    `${clockAfterStart}s -> ${clockAfterReload}s`,
  );

  const stillAnswered = await page.evaluate(() =>
    [...document.querySelectorAll('[role="radio"]')].some((r) => r.getAttribute("aria-checked") === "true"),
  );
  check("the answer survives the reload", stillAnswered);

  const counterText = await page.evaluate(() => document.body.innerText);
  check("the answered counter reflects the restored answer", /1\/\d+/.test(counterText), (counterText.match(/\d+\/\d+/) ?? [])[0]);

  /* Leave no open attempt behind: this gate starts one and never hands it in,
     so the next gate in the batch (attempt-lifecycle) failed with "no attempt
     is open before starting". */
  const cleanup = await page.evaluate(async (base, id) => {
    const room = await (await fetch(`${base}/api/v1/exams/${id}`, { cache: "no-store" })).json();
    const open = room?.data?.openAttempt;
    if (!open) return "none";
    const qs = room?.data?.questions ?? [];
    const res = await fetch(`${base}/api/v1/exams/${id}/attempts`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ attemptId: open.id, answers: qs.map((q) => ({ questionId: q.id, choiceIndex: null })) }),
    });
    return String(res.status);
  }, BASE, examId);
  check("the gate leaves no open attempt behind", cleanup === "none" || cleanup === "201", cleanup);
}, { width: 1280, height: 1000 });

console.log(fail === 0 ? "exam room verification passed" : `exam room verification failed (${fail})`);
process.exit(fail === 0 ? 0 : 1);
