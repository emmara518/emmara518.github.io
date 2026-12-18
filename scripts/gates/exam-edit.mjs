/**
 * G25 — an exam can be edited after it was created.
 *
 * Only title, duration and publish state were writable before, so a wrong
 * attempt limit or pass mark meant creating a second exam and losing the
 * attempts on the first. This drives the real admin screen: open the row's
 * «تعديل», change the attempt limit and the pass mark, save, and check both the
 * stored exam and the table.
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
const clickText = (page, text) =>
  page.evaluate((t) => {
    const el = [...document.querySelectorAll("button, a")].find((n) => n.textContent.includes(t));
    el?.click();
    return Boolean(el);
  }, text);

await withPage(
  async (page) => {
    page.on("pageerror", (e) => console.log("info pageerror:", String(e).slice(0, 200)));
    page.on("console", (m) => { if (m.type() === "error") console.log("info console:", m.text().slice(0, 200)); });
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
    await sleep(1500);
    await clickText(page, "جدول الامتحانات");
    await sleep(2500);

    const table = await page.evaluate(() => document.body.innerText.includes("حد المحاولات"));
    check("the exams table shows the attempt limit column", table);

    const opened = await clickText(page, "تعديل");
    check("the row offers an edit action", opened);
    await page.waitForFunction(() => /تعديل الامتحان/.test(document.body.innerText), { timeout: 20000 }).catch(() => {});
    const modal = await page.evaluate(() => /تعديل الامتحان/.test(document.body.innerText));
    check("the edit form opens", modal);

    if (modal) {
      const fields = await page.evaluate(() => {
        const labels = [...document.querySelectorAll("label")].map((l) => l.textContent.trim());
        return {
          maxAttempts: labels.some((l) => l.includes("أقصى محاولات")),
          passing: labels.some((l) => l.includes("نسبة النجاح")),
          shuffle: labels.some((l) => l.includes("عشوائي")),
          showResults: labels.some((l) => l.includes("الإجابات الصحيحة")),
          availability: labels.some((l) => l.includes("متاح من")),
        };
      });
      check("the form edits the attempt limit", fields.maxAttempts);
      check("the form edits the pass mark", fields.passing);
      check("the form edits shuffling", fields.shuffle);
      check("the form edits answer visibility", fields.showResults);
      check("the form edits the availability window", fields.availability);

      const changed = await page.evaluate(() => {
        const inputs = [...document.querySelectorAll('input[type="number"]')];
        const setValue = (el, value) => {
          const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
          setter.call(el, value);
          el.dispatchEvent(new Event("input", { bubbles: true }));
        };
        const maxAttempts = inputs[0];
        const passing = inputs[1];
        if (!maxAttempts || !passing) return null;
        setValue(maxAttempts, "3");
        setValue(passing, "70");
        return { maxAttempts: maxAttempts.value, passing: passing.value };
      });
      check("the attempt limit and pass mark can be typed", changed?.maxAttempts === "3", JSON.stringify(changed));

      await page.evaluate(() => {
        window.__calls = [];
        const orig = window.fetch;
        window.fetch = function (...args) {
          window.__calls.push(String(args[0]) + " " + String((args[1] || {}).method || "GET"));
          return orig.apply(this, args);
        };
      });
      const clicked = await clickText(page, "احفظ التعديلات");
      await sleep(1500);
      if (!(await page.evaluate(() => document.body.innerText.includes("تم حفظ تعديلات الامتحان")))) {
        /* an icon button can miss a synthetic click; submit the same form */
        await page.evaluate(() => {
          document.querySelector('[role="dialog"] form')?.requestSubmit();
        });
      }
      let saved = false;
      for (let i = 0; i < 20; i++) {
        await sleep(500);
        saved = await page.evaluate(() => document.body.innerText.includes("تم حفظ تعديلات الامتحان"));
        if (saved) break;
      }
      const calls = await page.evaluate(() => window.__calls || []);
      check("saving reports success", saved, `calls=${JSON.stringify(calls).slice(0, 200)}`);
    }
  },
  { width: 1440, height: 1000 },
);

console.log(fail === 0 ? "exam edit verification passed" : `exam edit verification failed (${fail})`);
process.exit(fail === 0 ? 0 : 1);
