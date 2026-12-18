/**
 * G30 — a question bank entry is filed under the course the admin picked.
 *
 * The add-question form never asked for a course: qCourseId started as
 * courses[0] and nothing changed it, so every question landed on the first
 * course in the list whatever the admin meant. This drives the real form: it
 * refuses to save without a course, then saves against the second course and
 * checks the stored row.
 */
import { withPage } from "./lib/browser.mjs";

const BASE = process.env.BASE || "http://localhost:3000";
const ADMIN = process.env.ADMIN_EMAIL || "admin";
const PASS = process.env.ADMIN_PASSWORD || "Adm1nDros!2026";
let fail = 0;
const check = (name, ok, detail) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? " — " + detail : ""}`);
  if (!ok) fail++;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/* the admin console swaps the frame during client-side navigation, so a read
   that lands mid-navigation must be retried rather than thrown away */
const evalSafe = async (page, fn, arg) => {
  for (let i = 0; i < 10; i++) {
    try {
      return await page.evaluate(fn, arg);
    } catch (e) {
      if (!String(e).includes("detached")) throw e;
      await sleep(800);
    }
  }
  throw new Error("the page kept navigating away from the read");
};
const clickText = async (page, text) => {
  for (let i = 0; i < 6; i++) {
    try {
      const ok = await page.evaluate((t) => {
        const el = [...document.querySelectorAll("button, a")].find((n) => (n.textContent || "").includes(t));
        el?.click();
        return Boolean(el);
      }, text);
      if (ok) return true;
    } catch {
      /* the frame was replaced by a navigation — wait and retry */
    }
    await sleep(1000);
  }
  return false;
};

await withPage(
  async (page) => {
    await page.goto(BASE + "/login", { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForSelector('input[autocomplete="username"], input[type="email"]', { timeout: 40000 });
    await page.type('input[type="email"], input[autocomplete="username"]', ADMIN);
    await page.type('input[type="password"]', PASS);
    await Promise.all([
      page.waitForNavigation({ waitUntil: "domcontentloaded", timeout: 60000 }).catch(() => {}),
      page.click('button[type="submit"]'),
    ]);
    await page.goto(BASE + "/admin", { waitUntil: "domcontentloaded", timeout: 60000 });
    await sleep(2000);
    await page.waitForFunction(() => document.body.innerText.length > 100, { timeout: 40000 }).catch(() => {});
    await sleep(2000);
    /* The console keeps its screen in the query string, and the sidebar labels
       were renamed in the parity redesign («الامتحانات والأسئلة», not
       «الامتحانات وبنك الأسئلة»). Open the screen by URL instead of hunting a
       label, so a copy change cannot turn this into a false red. */
    await page.goto(BASE + "/admin?c=exams&s=questions_manage", { waitUntil: "domcontentloaded", timeout: 60000 });
    const navOk = await page
      .waitForFunction(() => document.body.innerText.includes("حفظ السؤال في البنك"), { timeout: 40000 })
      .then(() => true)
      .catch(() => false);
    check("the exams section opens", navOk);
    await page.waitForFunction(() => document.body.innerText.includes("حفظ السؤال في البنك"), { timeout: 40000 }).catch(() => {});
    await sleep(1500);
    const addOk = await evalSafe(page, () => document.body.innerText.includes("حفظ السؤال في البنك"));
    check("the single-question form opens", addOk);
    await page.waitForFunction(() => document.body.innerText.includes("حفظ السؤال في البنك"), { timeout: 30000 }).catch(() => {});
    await sleep(2500);

    const courseSelect = await evalSafe(page, () => {
      const labels = [...document.querySelectorAll("label")];
      const label = labels.find((l) => (l.textContent || "").trim().startsWith("الكورس"));
      const sel = label?.querySelector("select");
      if (!sel) return null;
      return { options: [...sel.options].map((o) => ({ v: o.value, t: o.textContent.trim() })), value: sel.value };
    });
    check("the form asks which course the question belongs to", Boolean(courseSelect));
    check("no course is pre-picked", courseSelect?.value === "", JSON.stringify(courseSelect?.value));
    const real = (courseSelect?.options ?? []).filter((o) => o.v);
    check("the course list is populated", real.length >= 2, `${real.length} courses`);

    await evalSafe(page, () => {
      const form = [...document.querySelectorAll("form")].find((f) => f.textContent.includes("حفظ السؤال في البنك"));
      form?.requestSubmit();
    });
    await sleep(1500);
    const refused = await evalSafe(page, () => document.body.innerText.includes("اختر الكورس"));
    check("saving without a course is refused", refused);

    const picked = real[1];
    const prompt = "سؤال بوابة الكورس الصريح 1218: 2 + 2 = ?";
    await evalSafe(
      page,
      ({ pickedValue, prompt }) => {
        const setVal = (el, v) => {
          const proto =
            el instanceof HTMLSelectElement
              ? HTMLSelectElement.prototype
              : el instanceof HTMLTextAreaElement
                ? HTMLTextAreaElement.prototype
                : HTMLInputElement.prototype;
          const setter = Object.getOwnPropertyDescriptor(proto, "value").set;
          setter.call(el, v);
          el.dispatchEvent(new Event("input", { bubbles: true }));
          el.dispatchEvent(new Event("change", { bubbles: true }));
        };
        const labels = [...document.querySelectorAll("label")];
        const byLabel = (needle) => {
          const l = labels.find((x) => (x.textContent || "").includes(needle));
          return l?.querySelector("input, select, textarea") ?? null;
        };
        setVal(byLabel("الكورس"), pickedValue);
        const topic = byLabel("الموضوع / الدرس");
        if (topic) setVal(topic, "بوابة 1218");
        const q = byLabel("نص السؤال أو المعادلة");
        if (q) setVal(q, prompt);
        ["الخيار الأول (1)", "الخيار الثاني (2)", "الخيار الثالث (3)", "الخيار الرابع (4)"].forEach((label, i) => {
          const el = byLabel(label);
          if (el) setVal(el, String(i + 1));
        });
      },
      { pickedValue: picked.v, prompt },
    );
    await sleep(400);
    await page.evaluate(() => {
      const form = [...document.querySelectorAll("form")].find((f) => f.textContent.includes("حفظ السؤال في البنك"));
      form?.requestSubmit();
    });

    let saved = false;
    for (let i = 0; i < 24; i++) {
      await sleep(500);
      saved = await page.evaluate(() => document.body.innerText.includes("تمت إضافة السؤال"));
      if (saved) break;
    }
    check("the question is saved", saved);

    const stored = await evalSafe(page, async () => {
      const res = await fetch("/api/v1/admin/questions");
      const json = await res.json().catch(() => null);
      const rows = json?.data?.questions ?? [];
      const row = rows.find((r) => (r.prompt || "").includes("بوابة الكورس الصريح 1218"));
      return row ? { id: row.id, courseId: row.courseId } : null;
    });
    check("the stored question carries the picked course", stored?.courseId === picked.v, `${stored?.courseId} vs ${picked.v}`);

    if (stored?.id) {
      const del = await page.evaluate(async (id) => {
        const res = await fetch(`/api/v1/admin/questions/${id}`, { method: "DELETE" });
        return res.status;
      }, stored.id);
      check("the gate removes its own question", del === 200, String(del));
    }
  },
  { width: 1440, height: 1000 },
);

console.log(fail === 0 ? "question course verification passed" : `question course verification failed (${fail})`);
process.exit(fail === 0 ? 0 : 1);
