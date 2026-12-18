/**
 * G28 — the lesson video duration field is minutes, the API stores seconds.
 *
 * The add-video field is labelled in minutes but the payload used to send the
 * typed number as seconds, so a 5-minute video was stored as 5s and the course
 * showed «0 دقيقة». This drives the real admin form and checks the request that
 * actually goes out.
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
    await page.goto(BASE + "/admin", { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForFunction(() => document.body.innerText.includes("الفيديوهات والمحاضرات"), { timeout: 40000 }).catch(() => {});
    await sleep(2000);
    await page.evaluate(() => {
      const b = [...document.querySelectorAll("button")].find((n) => n.textContent.includes("الفيديوهات والمحاضرات"));
      b?.click();
    });
    await sleep(2500);

    const card = await page.evaluate(() => {
      const b = document.querySelector('button[class*="shadow-card"]');
      b?.scrollIntoView({ block: "center" });
      b?.click();
      return Boolean(b);
    });
    check("a course card opens the content manager", card);
    await sleep(2500);

    const opened = await page.evaluate(() => {
      const b = [...document.querySelectorAll("button")].find((n) => n.textContent.includes("إضافة فيديو للدرس"));
      b?.scrollIntoView({ block: "center" });
      b?.click();
      return Boolean(b);
    });
    check("a lesson offers an add-video form", opened);
    await page.waitForFunction(() => document.body.innerText.includes("YouTube ID"), { timeout: 15000 }).catch(() => {});
    if (!opened) {
      console.log(`video duration verification failed (${fail})`);
      process.exit(1);
    }

    const title = "اختبار مدة فيديو 1218";
    await page.evaluate((title) => {
      const inputs = [...document.querySelectorAll("form input")];
      const setVal = (el, v) => {
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
        setter.call(el, v);
        el.dispatchEvent(new Event("input", { bubbles: true }));
      };
      const byPlaceholder = (p) => inputs.find((i) => i.getAttribute("placeholder") === p);
      setVal(byPlaceholder("عنوان الفيديو"), title);
      setVal(byPlaceholder("YouTube ID"), "dQw4w9WgXcQ");
      setVal(byPlaceholder("دقيقة"), "5");
      window.__posts = [];
      const orig = window.fetch;
      window.fetch = function (...args) {
        const url = String(args[0]);
        const opt = args[1] || {};
        if (opt.method === "POST" && url.includes("/api/v1/admin/videos")) {
          try { window.__posts.push(String(opt.body)); } catch {}
        }
        return orig.apply(this, args);
      };
    }, title);

    await page.evaluate(() => {
      const btn = [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "إضافة");
      btn?.click();
    });

    let saved = false;
    for (let i = 0; i < 24; i++) {
      await sleep(500);
      saved = await page.evaluate(() => document.body.innerText.includes("تم إضافة الفيديو"));
      if (saved) break;
    }
    const posts = await page.evaluate(() => window.__posts || []);
    check("the form sends the video", posts.length > 0, `${posts.length} POST`);
    let body = null;
    try { body = posts.length ? JSON.parse(posts[0]) : null; } catch {}
    check("the typed 5 minutes is stored as 300 seconds", body?.durationSec === 300, JSON.stringify(body));
    check("the video is saved", saved);

    await sleep(1500);
    const listed = await page.evaluate((t) => document.body.innerText.includes(t), title);
    check("the new video shows in the lesson", listed);
  },
  { width: 1440, height: 1000 },
);

console.log(fail === 0 ? "video duration verification passed" : `video duration verification failed (${fail})`);
process.exit(fail === 0 ? 0 : 1);
