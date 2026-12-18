/**
 * G26 — a course can be edited after it was created.
 *
 * Title, price, summary, grade, subject and status were fixed at creation, so a
 * typo in the price or a course filed under the wrong grade meant building a
 * second course and moving its lessons and students by hand. This drives the
 * real admin screen: open the row's «تعديل الكورس», change the price and the
 * summary, save, and check the request and the stored row afterwards.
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
    await page.goto(BASE + "/login", { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.type('input[type="email"], input[autocomplete="username"]', ADMIN);
    await page.type('input[type="password"]', PASS);
    await Promise.all([
      page.waitForNavigation({ waitUntil: "domcontentloaded", timeout: 60000 }).catch(() => {}),
      page.click('button[type="submit"]'),
    ]);

    // The console keeps its screen in the query string and its row actions live
    // on the table screen; the sidebar click only expands a group.
    await page.goto(BASE + "/admin?s=courses_table", { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForFunction(() => document.querySelectorAll("tbody tr").length > 0, { timeout: 40000 }).catch(() => {});
    await sleep(2000);

    const opened = await page.evaluate(() => {
      const btn = [...document.querySelectorAll("button")].find((b) => b.getAttribute("title") === "تعديل الكورس");
      btn?.click();
      return Boolean(btn);
    });
    check("the course row offers an edit action", opened);
    await page.waitForFunction(() => /تعديل الكورس/.test(document.body.innerText), { timeout: 20000 }).catch(() => {});
    const modal = await page.evaluate(() => /تعديل الكورس/.test(document.body.innerText));
    check("the edit form opens", modal);
    if (!modal) {
      console.log(`course edit verification failed (${fail})`);
      process.exit(1);
    }

    const labels = await page.evaluate(() =>
      [...document.querySelectorAll('[role="dialog"] label')].map((l) => l.textContent.trim()),
    );
    for (const [name, needle] of [
      ["title", "عنوان الكورس"],
      ["summary", "النبذة"],
      ["price", "السعر"],
      ["status", "الحالة"],
      ["grade", "الصف الدراسي"],
      ["subject", "المادة"],
    ]) {
      check(`the form edits the ${name}`, labels.some((l) => l.includes(needle)));
    }

    const stamp = "تعديل تجريبي " + Date.now().toString().slice(-5);
    const typedPrice = await setFieldByLabel(page, "السعر", "777");
    const typedSummary = await setFieldByLabel(page, "النبذة", stamp);
    check("the price and summary can be typed", typedPrice === "777" && typedSummary === stamp, `${typedPrice}/${typedSummary}`);

    await recordFetch(page);
    await page.evaluate(() => document.querySelector('[role="dialog"] form')?.requestSubmit());
    let saved = false;
    for (let i = 0; i < 30; i++) {
      await sleep(500);
      saved = await page.evaluate(() => document.body.innerText.includes("تم حفظ تعديلات الكورس"));
      if (saved) break;
    }
    const calls = await readCalls(page);
    check(
      "saving sends a PATCH to the course",
      calls.some((c) => c.startsWith("/api/v1/admin/courses/") && c.endsWith("PATCH")),
      `calls=${JSON.stringify(calls).slice(0, 240)}`,
    );
    check("saving reports success", saved);

    const patch = await page.evaluate(async (stamp) => {
      const res = await fetch("/api/v1/admin/courses");
      const json = await res.json().catch(() => null);
      const rows = json?.data?.courses ?? json?.courses ?? json?.data ?? [];
      const row = (Array.isArray(rows) ? rows : []).find((r) => r.summary === stamp);
      return row ? { id: row.id, price: row.priceCents, summary: row.summary } : null;
    }, stamp);
    check("the stored course has the new price", patch?.price === 77700, JSON.stringify(patch));
    check("the stored course has the new summary", patch?.summary === stamp, JSON.stringify(patch));

    await page.reload({ waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForFunction(() => document.body.innerText.includes("الكورسات"), { timeout: 40000 }).catch(() => {});
    await page.goto(BASE + "/admin?s=courses_table", { waitUntil: "domcontentloaded", timeout: 60000 });
    await sleep(2000);
    await sleep(2500);
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll("button")].find((b) => b.getAttribute("title") === "تعديل الكورس");
      btn?.click();
    });
    await page.waitForFunction(() => /تعديل الكورس/.test(document.body.innerText), { timeout: 20000 }).catch(() => {});
    const reopened = await readFieldByLabel(page, "النبذة");
    check("reopening the form shows the saved summary", reopened === stamp, String(reopened));
  },
  { width: 1440, height: 1000 },
);

console.log(fail === 0 ? "course edit verification passed" : `course edit verification failed (${fail})`);
process.exit(fail === 0 ? 0 : 1);
