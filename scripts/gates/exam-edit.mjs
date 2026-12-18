/**
 * G25 — an exam can be edited after it was created.
 *
 * Only title, duration and publish state were writable before, so a wrong
 * attempt limit or pass mark meant creating a second exam and losing the
 * attempts on the first. This drives the real admin screen: open the row's
 * «تعديل», change the attempt limit and the pass mark, save, and check both the
 * request that went out and the table afterwards.
 */
import { withPage } from "./lib/browser.mjs";
import { readCalls, readFieldByLabel, recordFetch, setFieldByLabel } from "./lib/form.mjs";

const BASE = process.env.BASE || "http://localhost:3000";
const ADMIN = process.env.ADMIN_EMAIL || "admin";
const PASS = process.env.ADMIN_PASSWORD || "Adm1nDros!2026";
let fail = 0;
const check = (name, ok, detail) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? " — " + detail : ""}`);
  if (!ok) fail++;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clickText = (page, text) =>
  page.evaluate((t) => {
    const el = [...document.querySelectorAll("button, a")].find((n) => n.textContent.includes(t));
    el?.click();
    return Boolean(el);
  }, text);

await withPage(
  async (page) => {
    page.on("pageerror", (e) => console.log("info pageerror:", String(e).slice(0, 200)));
    page.on("response", async (r) => {
      if (!r.url().includes("/api/v1/admin/exams")) return;
      const body = await r.text().catch(() => "");
      console.log("info", r.request().method(), r.url().replace(BASE, ""), r.status(), body.slice(0, 240));
    });
    await page.goto(BASE + "/login", { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.type('input[type="email"], input[autocomplete="username"]', ADMIN);
    await page.type('input[type="password"]', PASS);
    await Promise.all([
      page.waitForNavigation({ waitUntil: "domcontentloaded", timeout: 60000 }).catch(() => {}),
      page.click('button[type="submit"]'),
    ]);

    await page.goto(BASE + "/admin", { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForFunction(() => document.body.innerText.includes("الامتحانات"), { timeout: 40000 }).catch(() => {});
    await clickText(page, "الامتحانات");
    await sleep(900);
    await clickText(page, "جدول الامتحانات");
    await sleep(1200);

    const table = await page.evaluate(() => document.body.innerText.includes("حد المحاولات"));
    check("the exams table shows the attempt limit column", table);

    const opened = await clickText(page, "تعديل");
    check("the row offers an edit action", opened);
    await page.waitForFunction(() => /تعديل الامتحان/.test(document.body.innerText), { timeout: 20000 }).catch(() => {});
    const modal = await page.evaluate(() => /تعديل الامتحان/.test(document.body.innerText));
    check("the edit form opens", modal);

    if (!modal) {
      console.log(`exam edit verification failed (${fail})`);
      process.exit(1);
    }

    const labels = await page.evaluate(() =>
      [...document.querySelectorAll('[role="dialog"] label')].map((l) => l.textContent.trim()),
    );
    for (const [name, needle] of [
      ["attempt limit", "أقصى محاولات"],
      ["pass mark", "نسبة النجاح"],
      ["shuffling", "ترتيب عشوائي"],
      ["answer visibility", "الإجابات الصحيحة"],
      ["availability window", "متاح من"],
    ]) {
      check(`the form edits the ${name}`, labels.some((l) => l.includes(needle)));
    }

    const typedMax = await setFieldByLabel(page, "أقصى محاولات", "3");
    const typedPass = await setFieldByLabel(page, "نسبة النجاح", "70");
    check("the attempt limit and pass mark can be typed", typedMax === "3" && typedPass === "70", `${typedMax}/${typedPass}`);

    const before = {
      max: await readFieldByLabel(page, "أقصى محاولات"),
      pass: await readFieldByLabel(page, "نسبة النجاح"),
    };
    check("the typed values stick in the form", before.max === "3" && before.pass === "70", JSON.stringify(before));

    const examTitle = await readFieldByLabel(page, "عنوان الامتحان");
    await recordFetch(page);
    await page.evaluate(() => document.querySelector('[role="dialog"] form')?.requestSubmit());
    let saved = false;
    for (let i = 0; i < 30; i++) {
      await sleep(500);
      saved = await page.evaluate(() => document.body.innerText.includes("تم حفظ تعديلات الامتحان"));
      if (saved) break;
    }
    const calls = await readCalls(page);
    check(
      "saving sends a PATCH to the exam",
      calls.some((c) => c.startsWith("/api/v1/admin/exams/") && c.endsWith("PATCH")),
      `calls=${JSON.stringify(calls).slice(0, 240)}`,
    );
    check("saving reports success", saved);
    const stillOpen = await page.evaluate(() => /تعديل الامتحان/.test(document.body.innerText));
    check("the form closes after saving", !stillOpen);

    await page.reload({ waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForFunction(() => document.body.innerText.includes("الامتحانات"), { timeout: 40000 }).catch(() => {});
    await clickText(page, "الامتحانات");
    await sleep(900);
    await clickText(page, "جدول الامتحانات");
    await sleep(1200);
    const row = await page.evaluate((examTitle) => {
      const tr = [...document.querySelectorAll("tr")].find((r) => (r.innerText || "").includes(examTitle));
      if (!tr) return null;
      const btn = tr.querySelector('button[title="تعديل الامتحان"], button[aria-label*="تعديل"]');
      btn?.click();
      return tr.innerText.replace(/\s+/g, " ").trim();
    }, examTitle);
    check("the edited exam is still listed", Boolean(row), row ?? "row not found");
    await page.waitForFunction(() => /تعديل الامتحان/.test(document.body.innerText), { timeout: 20000 }).catch(() => {});
    const keptMax = await readFieldByLabel(page, "أقصى محاولات");
    const keptPass = await readFieldByLabel(page, "نسبة النجاح");
    check("reopening the form shows the saved attempt limit", keptMax === "3", String(keptMax));
    check("reopening the form shows the saved pass mark", keptPass === "70", String(keptPass));
  },
  { width: 1440, height: 1000 },
);

console.log(fail === 0 ? "exam edit verification passed" : `exam edit verification failed (${fail})`);
process.exit(fail === 0 ? 0 : 1);
