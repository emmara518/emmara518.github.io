/**
 * G31 — كل عنصر بيتفوکس بالكيبورد بياخد حلقة التركيز البنفسجية (#7c3aed = 124,58,237).
 *
 * التركيز بالماوس مش بيظهر :focus-visible، فالبوابة بتتنقّل بـTab حقيقي (puppeteer
 * keyboard) وبتقرا computed outlineColor لكل عنصر مركّز. أي لون تاني (أوتلاين
 * المتصفح الافتراضي، أو لون من غير التوكن) بيتحسب فرق.
 */
import { withPage } from "./lib/browser.mjs";

const BASE = process.env.BASE || "http://localhost:3000";
const PAGES = (process.env.FOCUS_PAGES || "/login,/register,/").split(",").map((p) => p.trim()).filter(Boolean);
const TABS = Number(process.env.FOCUS_TABS || 12);
const RING = "rgb(124, 58, 237)";
let fail = 0;
const check = (name, ok, detail) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? " — " + detail : ""}`);
  if (!ok) fail++;
};

await withPage(async (page) => {
  for (const path of PAGES) {
    await page.goto(BASE + path, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForFunction(() => document.body.innerText.length > 30, { timeout: 20000 }).catch(() => {});
    await new Promise((r) => setTimeout(r, 1800));
    await page.evaluate(() => document.body.focus());
    const seen = [];
    for (let i = 0; i < TABS; i++) {
      await page.keyboard.press("Tab");
      const row = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return null;
        const cs = getComputedStyle(el);
        return {
          tag: el.tagName,
          label: (el.getAttribute("aria-label") || el.getAttribute("placeholder") || (el.textContent || "").trim()).replace(/\s+/g, " ").slice(0, 24),
          focusVisible: el.matches(":focus-visible"),
          color: cs.outlineColor,
          width: cs.outlineWidth,
          style: cs.outlineStyle,
        };
      });
      if (!row) break;
      if (seen.some((s) => s.tag === row.tag && s.label === row.label)) continue;
      seen.push(row);
    }
    const wrong = seen.filter((s) => s.style !== "none" && s.color !== RING);
    check(
      `${path}: كل عنصر مركّز بالتاب بياخد حلقة بنفسجية`,
      seen.length > 0 && wrong.length === 0,
      wrong.length
        ? `${wrong.length}/${seen.length} بلون تاني — ` + wrong.map((w) => `${w.tag}«${w.label}»=${w.color}`).join(" · ")
        : `${seen.length} عنصر كلهم ${RING}`,
    );
  }
}, { width: 1440, height: 900 });

console.log(fail === 0 ? "focus ring verification passed" : `focus ring verification failed (${fail})`);
process.exit(fail === 0 ? 0 : 1);
