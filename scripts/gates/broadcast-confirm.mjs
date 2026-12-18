/**
 * G32 — a bulk notification asks before it goes out.
 *
 * The send button posted straight to /api/v1/admin/communications/broadcast, so
 * one click pushed a notification to every student in the audience with no way
 * back. This drives the real form and checks that submitting opens a
 * confirmation that names the audience, that nothing is sent before confirming,
 * and that cancelling sends nothing.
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

await withPage(
  async (page) => {
    await page.goto(BASE + "/login", { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForSelector('input[autocomplete="username"], input[type="email"]', { timeout: 40000 });
    await page.type('input[autocomplete="username"], input[type="email"]', ADMIN);
    await page.type('input[type="password"]', PASS);
    await Promise.all([
      page.waitForNavigation({ waitUntil: "domcontentloaded", timeout: 60000 }).catch(() => {}),
      page.click('button[type="submit"]'),
    ]);
    await page.goto(BASE + "/admin?c=communications&s=sms_messages", { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForFunction(() => document.body.innerText.includes("الشريحة المستهدفة"), { timeout: 40000 }).catch(() => {});
    await sleep(2500);

    const form = await evalSafe(page, () => {
      const f = [...document.querySelectorAll("form")].find((x) => x.textContent.includes("الشريحة المستهدفة"));
      if (!f) return false;
      const setVal = (el, v) => {
        const proto = el instanceof HTMLSelectElement
          ? HTMLSelectElement.prototype
          : el instanceof HTMLTextAreaElement
            ? HTMLTextAreaElement.prototype
            : HTMLInputElement.prototype;
        const setter = Object.getOwnPropertyDescriptor(proto, "value").set;
        setter.call(el, v);
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
      };
      const labels = [...f.querySelectorAll("label")];
      const byLabel = (needle) => {
        const l = labels.find((x) => (x.textContent || "").includes(needle));
        return l?.querySelector("input, select, textarea") ?? null;
      };
      const title = byLabel("عنوان التنبيه");
      const bodyEl = byLabel("نص التنبيه");
      if (title) setVal(title, "تنبيه بوابة 1218");
      if (bodyEl) setVal(bodyEl, "نص تجربة بوابة التأكيد");
      window.__posts = [];
      const orig = window.fetch;
      window.fetch = function (...args) {
        const url = String(args[0]);
        const opt = args[1] || {};
        if (opt.method === "POST" && url.includes("communications/broadcast")) {
          window.__posts.push(url);
        }
        return orig.apply(this, args);
      };
      return true;
    });
    check("the broadcast form is on screen", form);
    if (!form) {
      console.log(`broadcast confirmation verification failed (${fail})`);
      process.exit(1);
    }

    await evalSafe(page, () => {
      const f = [...document.querySelectorAll("form")].find((x) => x.textContent.includes("الشريحة المستهدفة"));
      f?.requestSubmit();
    });
    await page.waitForFunction(() => document.body.innerText.includes("إرسال تنبيه جماعي"), { timeout: 20000 }).catch(() => {});
    const dialog = await evalSafe(page, () => ({
      open: document.body.innerText.includes("إرسال تنبيه جماعي"),
      namesAudience: document.body.innerText.includes("الطلاب فقط") || document.body.innerText.includes("جميع المستخدمين"),
      warns: document.body.innerText.includes("لا يمكن التراجع"),
    }));
    check("submitting asks for confirmation", dialog.open);
    check("the confirmation names the audience", dialog.namesAudience);
    check("the confirmation says it cannot be undone", dialog.warns);

    const sentBeforeConfirm = await evalSafe(page, () => (window.__posts || []).length);
    check("nothing is sent before confirming", sentBeforeConfirm === 0, `${sentBeforeConfirm} POST`);

    await evalSafe(page, () => {
      const b = [...document.querySelectorAll("button")].find((n) => n.textContent.trim() === "إلغاء");
      b?.click();
    });
    await sleep(1200);
    const sentAfterCancel = await evalSafe(page, () => (window.__posts || []).length);
    check("cancelling sends nothing", sentAfterCancel === 0, `${sentAfterCancel} POST`);
  },
  { width: 1440, height: 1000 },
);

console.log(fail === 0 ? "broadcast confirmation verification passed" : `broadcast confirmation verification failed (${fail})`);
process.exit(fail === 0 ? 0 : 1);
