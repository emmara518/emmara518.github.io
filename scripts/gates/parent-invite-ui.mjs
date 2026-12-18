/**
 * G21 — the parent-link code is reachable from the student's own settings.
 *
 * The API gate (G13) passed while the feature was unusable: production had no
 * invite secret, so `/api/v1/me/parent-invite` answered 500, the settings page
 * swallowed it with `.catch(() => null)`, and the «كود ربط ولي الأمر» card never
 * rendered — parent registration was impossible and nothing said why.
 *
 * This gate drives the real UI: open settings, click the «الأمان» tab, read the
 * six-digit code off the screen, regenerate it, and check it changed.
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

await withPage(
  async (page) => {
    await page.goto(BASE + "/login", { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.type('input[type="email"], input[autocomplete="username"]', EMAIL);
    await page.type('input[type="password"]', PASS);
    await Promise.all([
      page.waitForNavigation({ waitUntil: "networkidle2", timeout: 60000 }).catch(() => {}),
      page.click('button[type="submit"]'),
    ]);

    await page.goto(BASE + "/dashboard/settings", { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForFunction(() => document.body.innerText.includes("الأمان"), { timeout: 20000 }).catch(() => {});

    const clicked = await page.evaluate(() => {
      const tab = [...document.querySelectorAll('[role="tab"]')].find((t) => t.textContent.includes("الأمان"));
      tab?.click();
      return Boolean(tab);
    });
    check("the settings page has a security tab", clicked);

    const card = await page
      .waitForFunction(
        () => {
          const text = document.body.innerText;
          return /كود ربط ولي الأمر/.test(text) && (/\b\d{6}\b/.test(text) || /غير متاح الآن/.test(text));
        },
        { timeout: 15000 },
      )
      .then(() => true)
      .catch(() => false);
    check("the parent-link card renders on screen", card);

    const state = await page.evaluate(() => {
      const text = document.body.innerText;
      const code = (text.match(/\b(\d{6})\b/) ?? [])[1] ?? null;
      return { code, broken: /غير متاح الآن/.test(text) };
    });
    check("the code is shown, not silently missing", Boolean(state.code) && !state.broken, state.code ?? "no code");

    if (state.code) {
      const regenerated = await page.evaluate(async () => {
        const button = [...document.querySelectorAll("button")].find((b) => /جدّد|كود جديد|توليد/.test(b.textContent));
        button?.click();
        return Boolean(button);
      });
      check("the card offers a regenerate button", regenerated);
      if (regenerated) {
        const changed = await page
          .waitForFunction(
            (old) => {
              const text = document.body.innerText;
              const now = (text.match(/\b(\d{6})\b/) ?? [])[1] ?? null;
              return now !== null && now !== old;
            },
            { timeout: 15000 },
            state.code,
          )
          .then(() => true)
          .catch(() => false);
        check("regenerating issues a different code", changed);
      }
    }
  },
  { width: 1280, height: 1000 },
);

console.log(fail === 0 ? "parent invite ui verification passed" : `parent invite ui verification failed (${fail})`);
process.exit(fail === 0 ? 0 : 1);
