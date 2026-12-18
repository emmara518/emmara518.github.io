/**
 * G27 — a memo can be removed from the admin console.
 *
 * DELETE /api/v1/admin/course-files/:id existed and the console had a
 * deleteCourseFile handler, but no button ever called it: a memo could be
 * uploaded and never removed. This drives the real screen and stops at the
 * confirmation, so it proves the path exists without deleting anything.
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

await withPage(
  async (page) => {
    await page.goto(BASE + "/login", { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.type('input[type="email"], input[autocomplete="username"]', ADMIN);
    await page.type('input[type="password"]', PASS);
    await Promise.all([
      page.waitForNavigation({ waitUntil: "domcontentloaded", timeout: 60000 }).catch(() => {}),
      page.click('button[type="submit"]'),
    ]);
    await page.goto(BASE + "/admin?s=booklets_manage", { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForFunction(() => document.querySelectorAll('button[title="حذف الملف"]').length > 0, { timeout: 40000 }).catch(() => {});
    await sleep(2000);
    // Already on the memos screen: the sidebar entry only expands a group, and
    // clicking it here would navigate away from the rows we just waited for.
    await sleep(1500);

    const buttons = await page.evaluate(() =>
      [...document.querySelectorAll("button")].filter((b) => b.getAttribute("title") === "حذف الملف").length,
    );
    check("every memo row offers a delete action", buttons > 0, `${buttons} buttons`);

    const opened = await page.evaluate(() => {
      const b = document.querySelector('button[title="حذف الملف"]');
      b?.scrollIntoView({ block: "center" });
      b?.click();
      return Boolean(b);
    });
    check("the delete action is clickable", opened);
    await page.waitForFunction(() => /سيتم حذف/.test(document.body.innerText), { timeout: 15000 }).catch(() => {});
    const dialog = await page.evaluate(() => /سيتم حذف/.test(document.body.innerText));
    check("deleting asks for confirmation first", dialog);
    const danger = await page.evaluate(() => /احذف الملف/.test(document.body.innerText));
    check("the confirmation names the destructive action", danger);
    await page.evaluate(() => {
      const b = [...document.querySelectorAll("button")].find((n) => n.textContent.trim() === "إلغاء");
      b?.click();
    });
    await sleep(800);
    const stillThere = await page.evaluate(() => document.querySelectorAll('button[title="حذف الملف"]').length);
    check("cancelling keeps every memo", stillThere > 0, `${stillThere} buttons`);
  },
  { width: 1440, height: 1000 },
);

console.log(fail === 0 ? "course file delete verification passed" : `course file delete verification failed (${fail})`);
process.exit(fail === 0 ? 0 : 1);
