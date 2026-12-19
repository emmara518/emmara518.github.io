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
    /* The console keeps its screen in the query string and the sidebar labels
       were renamed in the parity redesign, so open the videos screen by URL. */
    await page.goto(BASE + "/admin?c=academic&s=videos_manage", { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForFunction(() => document.body.innerText.length > 100, { timeout: 40000 }).catch(() => {});
    await sleep(2500);

    /* Pick a course card by its own title rather than by a utility class. */
    const titles = (await (await fetch(BASE + "/api/v1/courses")).json())?.data?.courses?.map((c) => c.title) ?? [];
    const card = await page.evaluate((titles) => {
      const candidates = [...document.querySelectorAll("button, [role=button], a")].filter((n) => {
        const t = (n.textContent || "").replace(/\s+/g, " ").trim();
        return t.length > 3 && t.length < 200 && titles.some((title) => title && t.includes(title));
      });
      const b = candidates[0] ?? null;
      b?.scrollIntoView({ block: "center" });
      b?.click();
      return b ? (b.textContent || "").replace(/\s+/g, " ").trim().slice(0, 40) : null;
    }, titles);
    check("a course card opens the content manager", Boolean(card), card ?? `no card matching ${titles.slice(0, 2).join(" / ")}`);
    /* Wait for the lesson panel itself instead of a fixed sleep: the manager is
       client-rendered and a slow mount used to be read as a missing button. */
    const panelReady = await page
      .waitForFunction(() => document.body.innerText.includes("إضافة فيديو للدرس"), { timeout: 20000, polling: 250 })
      .then(() => true)
      .catch(() => false);
    const opened = await page.evaluate(() => {
      const b = [...document.querySelectorAll("button")].find((n) => n.textContent.includes("إضافة فيديو للدرس"));
      b?.scrollIntoView({ block: "center" });
      b?.click();
      return Boolean(b);
    });
    check(
      "a lesson offers an add-video form",
      panelReady && opened,
      panelReady ? `الزر ${opened ? "اتضغط" : "مش موجود بعد ما اللوحة ظهرت"}` : "لوحة الدرس ما ظهرتش في 20 ثانية",
    );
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

    const listed = await page
      .waitForFunction((t) => document.body.innerText.includes(t), { timeout: 20000, polling: 250 }, title)
      .then(() => true)
      .catch(() => false);
    const listingNow = await page.evaluate(() => document.body.innerText.replace(/\s+/g, " ").slice(0, 200));
    check(
      "the new video shows in the lesson",
      listed,
      listed ? `«${title}» ظاهر` : `«${title}» مش ظاهر بعد 20 ثانية — أول الشاشة: ${listingNow.slice(0, 120)}`,
    );
  },
  { width: 1440, height: 1000 },
);

console.log(fail === 0 ? "video duration verification passed" : `video duration verification failed (${fail})`);
process.exit(fail === 0 ? 0 : 1);
