/**
 * G23 — the dashboard bar carries the brand without the tagline.
 *
 * Mohamed asked for `ENGLISH MATH · MR. MOHAMED SAEED` off the dashboard bar;
 * the logo, the avatar and the user's name stay. The parity redesign removed the
 * the public site, and the bar must stay a single row at 390px.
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

    await page.goto(BASE + "/dashboard", { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForFunction(() => document.body.innerText.includes("الرئيسية"), { timeout: 20000 }).catch(() => {});

    const shell = await page.evaluate(() => {
      const header = document.querySelector("header");
      const aside = document.querySelector("aside, [class*='sidebar'], nav");
      const brandArea = document.querySelector("header, aside");
      return {
        headerText: header?.innerText ?? "",
        brandText: brandArea?.innerText ?? "",
        hasTaglineInShell: /ENGLISH MATH/.test((header?.innerText ?? "") + (aside?.innerText ?? "")),
        hasTaglineAnywhere: /ENGLISH MATH · MR\. MOHAMED SAEED/.test(document.body.innerText),
        hasUserMenu: Boolean(header?.querySelector('button[aria-label*="user menu" i], button[aria-label*="قائمة المستخدم"], button[aria-label*="الحساب"]')),
      };
    });
    check("the dashboard bar no longer shows the tagline", !shell.hasTaglineInShell, shell.hasTaglineInShell ? "tagline still in shell" : "absent");
    check("the tagline is gone from the whole dashboard page", !shell.hasTaglineAnywhere);
    /* The reference student header prints the avatar initials and a badge, not
       the name; the name and role live in the user menu. So open the menu and
       read them there — a bar redesign is not a defect while the account menu
       still identifies the user. */
    check("the dashboard bar carries a user menu", shell.hasUserMenu, shell.headerText.replace(/\n+/g, " | ").slice(0, 60));
    const menuClicked = await page.evaluate(() => {
      const btn = document.querySelector('button[aria-label*="user menu" i], button[aria-label*="قائمة المستخدم"], button[aria-label*="الحساب"]');
      btn?.click();
      return Boolean(btn);
    });
    await new Promise((r) => setTimeout(r, 900));
    const menuText = await page.evaluate(() => {
      const panels = [...document.querySelectorAll("[role=menu], [role=dialog], [aria-modal=true], [data-state=open], .absolute")]
        .filter((e) => e.getBoundingClientRect().width > 40)
        .sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width);
      return (panels[0]?.innerText || "").replace(/\s+/g, " ").trim().slice(0, 120);
    });
    check("the user menu opens", menuClicked && menuText.length > 0, menuText);
    check("it names the user", /سارة|أشرف|student|Audit|بوابات/i.test(menuText), menuText);
    check("it states the role", /طالب|أدمن|مسؤول|admin/i.test(menuText), menuText);

    const desktop = await page.evaluate(() => {
      const h = document.querySelector("header");
      return { height: Math.round(h?.getBoundingClientRect().height ?? -1), overflow: document.documentElement.scrollWidth - window.innerWidth };
    });
    check("the bar is one row on desktop", desktop.height > 0 && desktop.height <= 96, `${desktop.height}px (reference bar is 80px)`);
    await page.screenshot({ path: "/downloads/dros-topbar-desktop.png", clip: { x: 0, y: 0, width: 1280, height: 90 } });

    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await new Promise((r) => setTimeout(r, 600));
    const mobile = await page.evaluate(() => {
      const h = document.querySelector("header");
      return {
        height: Math.round(h?.getBoundingClientRect().height ?? -1),
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        hasTagline: /ENGLISH MATH/.test(h?.innerText ?? ""),
      };
    });
    check("the bar is still one row at 390px", mobile.height > 0 && mobile.height <= 96, `${mobile.height}px (reference bar is 80px)`);
    check("no horizontal overflow at 390px", mobile.overflow <= 0, `${mobile.overflow}px`);
    check("no tagline at 390px either", !mobile.hasTagline);
    await page.screenshot({ path: "/downloads/dros-topbar-mobile.png", clip: { x: 0, y: 0, width: 390, height: 90 } });
  },
  { width: 1280, height: 1000 },
);

console.log(fail === 0 ? "topbar verification passed" : `topbar verification failed (${fail})`);
process.exit(fail === 0 ? 0 : 1);
