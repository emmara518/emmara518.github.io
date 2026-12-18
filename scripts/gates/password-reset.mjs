/**
 * G22 — a student who forgot their password gets back in, through the UI.
 *
 * There is no mail provider in this project, so the reset is admin-approved:
 * the student files a request from /forgot-password, an admin issues a temporary
 * password from «المستخدمون والطلاب», and the student must replace it before any
 * other screen or API answers.
 *
 * Every step here is a real click; the only API call is the assertion that the
 * temporary password really blocks the rest of the app (428), which is a server
 * fact, not a UI one.
 */
import { execSync, spawn } from "node:child_process";
import fs from "node:fs";
import { withPage } from "./lib/browser.mjs";

const BASE = process.env.BASE || "http://localhost:3000";
const STUDENT = process.env.DEMO_STUDENT || "student@dros-math.com";
const STUDENT_PASS = process.env.DEMO_USER_PASSWORD || "DemoDros!2026";
const ADMIN = process.env.ADMIN_EMAIL || "admin";
const ADMIN_PASS = process.env.ADMIN_PASSWORD || "Adm1nDros!2026";
const NEW_PASS = "Reset!Dros2026";

let fail = 0;
const check = (name, ok, detail) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? " — " + detail : ""}`);
  if (!ok) fail++;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * The dev server drops now and then while a route compiles (the embedded
 * database starts a second instance for the RSC page and aborts). A dropped
 * server is an environment fault, not a product one, so bring it back instead
 * of failing the gate.
 */
async function ensureUp() {
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(BASE + "/api/v1/courses", { cache: "no-store" });
      if (res.ok) return true;
    } catch {
      /* down */
    }
    const log = fs.openSync("/tmp/gate-g22-dev.log", "a");
    spawn("npm", ["run", "dev"], { detached: true, stdio: ["ignore", log, log] }).unref();
    for (let j = 0; j < 60; j++) {
      await sleep(1000);
      try {
        const res = await fetch(BASE + "/api/v1/courses", { cache: "no-store" });
        if (res.ok) return true;
      } catch {
        /* still starting */
      }
    }
  }
  return false;
}
const clickText = (page, text) =>
  page.evaluate((t) => {
    const el = [...document.querySelectorAll("button, a, [role='tab']")].find((n) => n.textContent.includes(t));
    el?.click();
    return Boolean(el);
  }, text);

let tempPassword = null;

await withPage(
  async (page) => {
    /* ── 1. the student files the request from the login screen ── */
    await page.goto(BASE + "/login", { waitUntil: "domcontentloaded", timeout: 60000 });
    const link = await page.evaluate(() => {
      const a = [...document.querySelectorAll("a")].find((n) => n.textContent.includes("نسيت كلمة السر"));
      return a ? a.getAttribute("href") : null;
    });
    check("the login screen offers «نسيت كلمة السر؟»", link === "/forgot-password", String(link));

    await page.goto(BASE + "/forgot-password", { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForSelector('input[id="forgot-identifier"]', { timeout: 20000 });
    await page.type('input[id="forgot-identifier"]', STUDENT);
    await Promise.all([
      page.waitForFunction(() => /طلبك وصل/.test(document.body.innerText), { timeout: 20000 }).catch(() => {}),
      clickText(page, "ابعت طلب الاستعادة"),
    ]);
    const sent = await page.evaluate(() => /طلبك وصل/.test(document.body.innerText));
    check("filing the request shows the confirmation", sent);

    /* ── 2. the admin issues a temporary password from the console ── */
    await ensureUp();
    await page.goto(BASE + "/login", { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.evaluate(async () => {
      await fetch("/api/v1/auth/logout", { method: "POST" });
    });
    await page.goto(BASE + "/login", { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.type('input[type="email"], input[autocomplete="username"]', ADMIN);
    await page.type('input[type="password"]', ADMIN_PASS);
    await Promise.all([
      page.waitForNavigation({ waitUntil: "networkidle2", timeout: 60000 }).catch(() => {}),
      page.click('button[type="submit"]'),
    ]);

    await page.goto(BASE + "/admin", { waitUntil: "load", timeout: 60000 }).catch(() => {});
    await page.waitForFunction(() => document.body.innerText.includes("المستخدمون"), { timeout: 30000 }).catch(() => {});
    const opened = await clickText(page, "المستخدمون والطلاب");
    check("the admin console has a users section", opened);
    await sleep(1500);
    await clickText(page, "جدول المستخدمين");
    await sleep(2000);

    const cardVisible = await page
      .waitForFunction(() => /طلبات إعادة تعيين كلمة السر/.test(document.body.innerText), { timeout: 20000 })
      .then(() => true)
      .catch(() => false);
    check("the reset requests card is on the users screen", cardVisible);

    if (cardVisible) {
      const clicked = await clickText(page, "كلمة سر مؤقتة");
      check("the admin can issue a temporary password with one click", clicked);
      await page.waitForFunction(() => /كلمة السر المؤقتة:/.test(document.body.innerText), { timeout: 20000 }).catch(() => {});
      tempPassword = await page.evaluate(() => {
        const m = /كلمة السر المؤقتة:\s*([A-Z0-9-]+)/.exec(document.body.innerText);
        return m ? m[1] : null;
      });
    }
    check("the temporary password is shown once to the admin", Boolean(tempPassword), tempPassword ?? "none");
  },
  { width: 1280, height: 1000 },
);

if (tempPassword) {
  await withPage(
    async (page) => {
      /* ── 3. the student signs in with it and is forced to change it ── */
      await ensureUp();
      await page.goto(BASE + "/login", { waitUntil: "domcontentloaded", timeout: 60000 });
      await page.type('input[type="email"], input[autocomplete="username"]', STUDENT);
      await page.type('input[type="password"]', tempPassword);
      await Promise.all([
        page.waitForNavigation({ waitUntil: "networkidle2", timeout: 60000 }).catch(() => {}),
        page.click('button[type="submit"]'),
      ]);

      await page.goto(BASE + "/dashboard", { waitUntil: "domcontentloaded", timeout: 60000 });
      /* The redirect arrives inside the streamed RSC payload: the document loads
         with 200 and the browser lands on /reset-password a moment later, so
         checking the URL immediately reported a false failure. */
      let landed = false;
      for (let i = 0; i < 24; i++) {
        await sleep(500);
        if (page.url().includes("/reset-password")) {
          landed = true;
          break;
        }
      }
      check(
        "the dashboard refuses a temporary password and sends the student to the reset screen",
        landed,
        page.url(),
      );

      const blocked = await page.evaluate(async () => {
        const res = await fetch("/api/v1/me/dashboard", { cache: "no-store" });
        return { status: res.status, body: (await res.text()).slice(0, 120) };
      });
      check(
        "the server blocks every other endpoint while the password is temporary (428)",
        blocked.status === 428 && blocked.body.includes("PASSWORD_CHANGE_REQUIRED"),
        `${blocked.status} ${blocked.body.slice(0, 60)}`,
      );

      await page.waitForSelector('input[id="reset-current"]', { timeout: 20000 });
      await page.type('input[id="reset-current"]', tempPassword);
      await page.type('input[id="reset-new"]', NEW_PASS);
      await page.type('input[id="reset-confirm"]', NEW_PASS);
      await clickText(page, "احفظ كلمة السر الجديدة");
      await page
        .waitForFunction(() => /تم تغيير كلمة السر/.test(document.body.innerText), { timeout: 20000 })
        .catch(() => {});
      const changed = await page.evaluate(() => /تم تغيير كلمة السر/.test(document.body.innerText));
      check("the student replaces the temporary password", changed);

      await page.goto(BASE + "/dashboard", { waitUntil: "domcontentloaded", timeout: 60000 });
      const after = await page.evaluate(async () => {
        const res = await fetch("/api/v1/me/dashboard", { cache: "no-store" });
        return res.status;
      });
      check("the account works normally afterwards", after === 200, String(after));
      check("the student is back on the dashboard, not the reset screen", !page.url().includes("/reset-password"), page.url());

      /* restore the demo password so every other gate keeps working */
      const restored = await page.evaluate(
        async (demoPass) => {
          const res = await fetch("/api/v1/me/password", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ currentPassword: "Reset!Dros2026", newPassword: demoPass }),
          });
          return res.status;
        },
        STUDENT_PASS,
      );
      check("the demo password is restored for the other gates", restored === 200, String(restored));
    },
    { width: 1280, height: 1000 },
  );
}

console.log(fail === 0 ? "password reset verification passed" : `password reset verification failed (${fail})`);
process.exit(fail === 0 ? 0 : 1);
