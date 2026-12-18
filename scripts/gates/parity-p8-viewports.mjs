/**
 * P8 — 1440 و390: مفيش سكرول أفقي، مفيش عنصر طالع بره الشاشة، ومفيش
 * محتوى مقصوص بـoverflow.
 *
 *   BASE=http://localhost:3000 node scripts/gates/parity-p8-viewports.mjs
 */
import { gate, loadSpec, withPage, openScreen, watchConsole, label } from "./lib/parity.mjs";

const P = gate("P8", "1440 و390 — مفيش خروج عن الشاشة ولا قصّ");
const spec = loadSpec();
const screens = spec.screens.filter((s) => s.path && s.viewports !== false);
const VIEWPORTS = [
  { width: 1440, height: 900, name: "1440" },
  { width: 390, height: 844, name: "390" },
];
if (screens.length === 0) {
  P.unmeasured({ screen: "—", element: "مقاسات", note: "مفيش مسارات في الـspec" });
  P.finish({ passed: "spec للمسارات" });
}

const measure = () => {
  const doc = document.documentElement;
  const client = doc.clientWidth;
  const describe = (el) => {
    const cls = typeof el.className === "string" ? el.className.split(/\s+/).slice(0, 3).join(".") : "";
    const text = (el.innerText || "").replace(/\s+/g, " ").trim().slice(0, 30);
    return `<${el.tagName.toLowerCase()}${cls ? "." + cls : ""}>${text ? ` «${text}»` : ""}`;
  };
  const MOTION = /marquee|ticker|carousel|slider|swiper/i;
  /** A marquee, a carousel or a horizontally scrollable strip is wide on
   *  purpose: the reference runs the same ticker, and a table in a scroll
   *  container is the mobile pattern. Those are not "off screen" defects. */
  const inMotion = (el) => {
    let node = el;
    for (let i = 0; i < 5 && node && node !== document.body; i++, node = node.parentElement) {
      const cls = typeof node.className === "string" ? node.className : "";
      if (MOTION.test(cls) || node.hasAttribute("data-parity-skip")) return true;
      if (node.querySelector && node.querySelector('[class*="marquee"],[class*="ticker"]')) return true;
      const s = getComputedStyle(node);
      if (s.overflowX === "auto" || s.overflowX === "scroll") return true;
    }
    return false;
  };
  const skip = (el) => {
    const s = getComputedStyle(el);
    if (s.display === "none" || s.visibility === "hidden" || s.opacity === "0") return true;
    if (el.closest("[aria-hidden=true]")) return true;
    if (el.hasAttribute("data-parity-skip")) return true;
    if (s.textOverflow === "ellipsis") return true;
    if (inMotion(el)) return true;
    return false;
  };
  const outside = [];
  const clipped = [];
  for (const el of document.querySelectorAll("body *")) {
    if (el === document.body || el === doc) continue;
    if (skip(el)) continue;
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    if (s.position === "fixed" && (r.right <= 0 || r.left >= client)) continue;
    if (r.right > client + 1 || r.left < -1) {
      outside.push({ what: describe(el), left: Math.round(r.left), right: Math.round(r.right), width: Math.round(r.width) });
    }
    const overflowX = s.overflowX;
    if ((overflowX === "hidden" || overflowX === "clip") && el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 2 && (el.innerText || "").trim().length > 0) {
      clipped.push({ what: describe(el), client: el.clientWidth, scroll: el.scrollWidth });
    }
  }
  return { client, scroll: doc.scrollWidth, outside, clipped, height: doc.scrollHeight };
};

await withPage(async (page) => {
  const consoleWatch = watchConsole(page);
  for (const screen of screens) {
    for (const vp of VIEWPORTS) {
      await page.setViewport({ width: vp.width, height: vp.height, deviceScaleFactor: 1 });
      const opened = await openScreen(page, screen, { console: consoleWatch });
      if (opened.missingLogin) {
        P.unmeasured({ screen: label(screen), element: `مقاس ${vp.name}`, note: `دخول ${screen.role} مش متاح` });
        break;
      }
      const m = await page.evaluate(measure);
      const horizontal = m.scroll <= m.client + 1;
      P.check({
        screen: label(screen),
        element: `${vp.name} — مفيش سكرول أفقي`,
        ok: horizontal,
        expected: `scrollWidth ≤ ${m.client}`,
        actual: `scrollWidth ${m.scroll}`,
      });
      P.check({
        screen: label(screen),
        element: `${vp.name} — مفيش عنصر بره الشاشة`,
        ok: m.outside.length === 0,
        expected: "0 عنصر خارج الشاشة",
        actual: m.outside.length === 0 ? "0" : m.outside.slice(0, 5).map((o) => `${o.what} [${o.left}→${o.right}]`).join(" · ") + (m.outside.length > 5 ? ` … +${m.outside.length - 5}` : ""),
      });
      P.check({
        screen: label(screen),
        element: `${vp.name} — مفيش محتوى مقصوص`,
        ok: m.clipped.length === 0,
        expected: "0 عنصر مقصوص",
        actual: m.clipped.length === 0 ? "0" : m.clipped.slice(0, 5).map((c) => `${c.what} ${c.client}/${c.scroll}`).join(" · ") + (m.clipped.length > 5 ? ` … +${m.clipped.length - 5}` : ""),
      });
    }
  }
  consoleWatch.stop();
}, { width: 1440, height: 900 });

P.finish({ passed: "مقاسات مقيسة" });
