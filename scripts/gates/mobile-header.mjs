/**
 * G24 — one header on the mobile homepage, and the login button works.
 *
 * The homepage carries its own bar (DrosUniverseShowcase). The site header was
 * also baked into the static HTML for "/" — a 57px fixed bar at top:0 with no
 * visible content at 390px — and it sat above the page's own bar, so
 * `elementFromPoint` over «دخول الطالب» returned the empty bar and the button
 * could not be pressed at all on a phone.
 */
import { withPage } from "./lib/browser.mjs";

const BASE = process.env.BASE || "http://localhost:3000";
let fail = 0;
const check = (name, ok, detail) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? " — " + detail : ""}`);
  if (!ok) fail++;
};

await withPage(
  async (page) => {
    await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await page.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForFunction(() => document.body.innerText.length > 50, { timeout: 20000 }).catch(() => {});
    await new Promise((r) => setTimeout(r, 2000));

    const top = await page.evaluate(() => {
      const bars = [];
      for (const el of document.querySelectorAll("header")) {
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        if (r.top > 40 || r.height < 20) continue;
        bars.push({ pos: cs.position, h: Math.round(r.height), z: cs.zIndex, text: (el.innerText || "").replace(/\n+/g, " ").slice(0, 40) });
      }
      const link = [...document.querySelectorAll("a")].find((a) => a.textContent.includes("دخول الطالب"));
      let hit = null;
      if (link) {
        const r = link.getBoundingClientRect();
        const cx = Math.round(r.left + r.width / 2);
        const cy = Math.round(r.top + r.height / 2);
        const el = document.elementFromPoint(cx, cy);
        hit = {
          x: cx,
          y: cy,
          topTag: el ? el.tagName : null,
          clickable: el ? link.contains(el) || el === link : false,
          inViewport: r.top >= 0 && r.bottom <= window.innerHeight,
        };
      }
      return { bars, hit, path: location.pathname };
    });

    check("the homepage renders one header, not two", top.bars.length === 1, `${top.bars.length}: ${JSON.stringify(top.bars)}`);
    check("the login link is on screen at 390px", Boolean(top.hit) && top.hit.inViewport, JSON.stringify(top.hit));
    check("nothing covers the login link", Boolean(top.hit?.clickable), `${top.hit?.topTag} over (${top.hit?.x},${top.hit?.y})`);

    await page.screenshot({ path: "/downloads/dros-home-mobile-after.png", clip: { x: 0, y: 0, width: 390, height: 120 } });

    if (top.hit?.clickable) {
      await Promise.all([
        page.waitForNavigation({ waitUntil: "domcontentloaded", timeout: 30000 }).catch(() => {}),
        page.evaluate(() => {
          [...document.querySelectorAll("a")].find((a) => a.textContent.includes("دخول الطالب"))?.click();
        }),
      ]);
      check("pressing it opens the login page", page.url().includes("/login"), page.url());
    }

    /* other public pages still get the site header */
    await page.goto(BASE + "/courses", { waitUntil: "domcontentloaded", timeout: 60000 });
    await new Promise((r) => setTimeout(r, 1500));
    const courses = await page.evaluate(() => {
      const bars = [];
      for (const el of document.querySelectorAll("header")) {
        const r = el.getBoundingClientRect();
        if (r.top > 40 || r.height < 20) continue;
        bars.push({ h: Math.round(r.height), text: (el.innerText || "").replace(/\n+/g, " ").slice(0, 40) });
      }
      return bars;
    });
    check("the courses page still shows one site header", courses.length === 1, JSON.stringify(courses));
  },
  { width: 390, height: 844 },
);

console.log(fail === 0 ? "mobile header verification passed" : `mobile header verification failed (${fail})`);
process.exit(fail === 0 ? 0 : 1);
