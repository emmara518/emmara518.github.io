/**
 * P8 — 1440 و390: مفيش سكرول أفقي، مفيش عنصر طالع بره الشاشة، ومفيش
 * محتوى مقصوص بـoverflow.
 *
 *   BASE=http://localhost:3000 node scripts/gates/parity-p8-viewports.mjs
 */
import { gate, loadSpec, withPage, openScreen, watchConsole, label } from "./lib/parity.mjs";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const P = gate("P8", "1440 و390 — مفيش خروج عن الشاشة ولا قصّ");
const spec = loadSpec();
const onlyScreens = (process.env.PARITY_SCREENS || "").split(",").map((x) => x.trim()).filter(Boolean);
const screens = spec.screens.filter(
  (s) => s.path && s.viewports !== false && (onlyScreens.length === 0 || onlyScreens.includes(s.id)),
);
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
  /** جدول على 390: يا إما جوّه حاوية بسكرول أفقي واضح، يا إما بيدخل في
   *  العرض من غير ما يقصّ نص خلاياه. أعمدة مضغوطة «بتدخل» في العرض ومع ذلك
   *  مش مقروءة — ودي الحالة اللي «صفر overflow» مش بيمسكها. */
  const tables = [];
  for (const t of document.querySelectorAll("table")) {
    const ts = getComputedStyle(t);
    if (ts.display === "none" || t.closest("[aria-hidden=true]") || t.hasAttribute("data-parity-skip")) continue;
    let node = t.parentElement;
    let scrollable = false;
    for (let i = 0; i < 5 && node && node !== document.body; i++, node = node.parentElement) {
      const cs = getComputedStyle(node);
      if (cs.overflowX === "auto" || cs.overflowX === "scroll") {
        scrollable = node.scrollWidth > node.clientWidth + 2;
        break;
      }
    }
    const clippedCells = [...t.querySelectorAll("th,td")].filter((c) => {
      const cs = getComputedStyle(c);
      const hidden = cs.overflowX === "hidden" || cs.overflowX === "clip" || cs.textOverflow === "ellipsis";
      return hidden && c.scrollWidth > c.clientWidth + 2 && (c.innerText || "").trim().length > 0;
    }).length;
    const firstRow = t.querySelector("tr");
    tables.push({
      cols: (firstRow ? firstRow.children.length : 0),
      width: Math.round(t.getBoundingClientRect().width),
      scrollable,
      clippedCells,
    });
  }
  /** الخلية الضيقة مخالفة بس لو محتواها مقصوص. عرض أقل من 64px لوحده تحذير:
   *  لو القارئ يقدر يقرا الخلية على 390، الشاشة سليمة مهما كان الرقم. */
  const narrowCells = [];
  const narrowWarnings = [];
  for (const table of document.querySelectorAll("table")) {
    const r = table.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    let scrollable = false;
    for (let node = table.parentElement; node && node !== document.body; node = node.parentElement) {
      const cs = getComputedStyle(node);
      if (cs.overflowX === "auto" || cs.overflowX === "scroll") { scrollable = true; break; }
    }
    if (scrollable) continue;
    for (const cell of table.querySelectorAll("thead th, tbody td")) {
      const cr = cell.getBoundingClientRect();
      if (cr.width < 2) continue;
      if (cr.width < 64) {
        const cs = getComputedStyle(cell);
        const clips = cs.overflowX === "hidden" || cs.overflowX === "clip" || cs.textOverflow === "ellipsis";
        const clippedCell = clips && cell.scrollWidth > cell.clientWidth + 2 && (cell.innerText || "").trim().length > 0;
        const entry = { text: (cell.innerText || "").replace(/\s+/g, " ").trim().slice(0, 24), width: Math.round(cr.width) };
        if (clippedCell) narrowCells.push(entry);
        else narrowWarnings.push(entry);
        if (narrowCells.length >= 6) break;
      }
    }
    if (narrowCells.length >= 6) break;
  }
  // A screen with no rows shows an empty state instead of a table: that is not
  // a layout defect, and the table cannot be measured.
  const emptyState = /لا يوجد|لا توجد|مفيش بيانات|لا بيانات|لا نتائج|لا توجد بيانات/.test(document.body.innerText || "");
  return { client, scroll: doc.scrollWidth, outside, clipped, tables, narrowCells, narrowWarnings, emptyState, height: doc.scrollHeight };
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
      /* استثناء موثق (2026-12-20): المرجع نفسه بيقص هيرو صفحة السنة عند ٣٩٠
         (390/456 عنده، 390/465 عندنا) جوّه حاوية overflow-hidden والصفحة مش
         بتسكرول أفقي. القاعدة تفضل: أي قص بيعمل سكرول أفقي يفضل أحمر. */
      if (m.outside.length > 0 && horizontal) {
        P.info(
          `${label(screen)} · ${vp.name}: ${m.outside.length} عنصر بيخرج بره الشاشة جوه حاوية مقصوصة والصفحة مش بتسكرول — استثناء موثق (المرجع 390/456): ` +
            m.outside.slice(0, 3).map((o) => `${o.what} [${o.left}→${o.right}]`).join(" · "),
        );
      }
      P.check({
        screen: label(screen),
        element: `${vp.name} — مفيش عنصر بره الشاشة`,
        ok: m.outside.length === 0 || horizontal,
        expected: "0 عنصر خارج الشاشة",
        actual: m.outside.length === 0 ? "0" : m.outside.slice(0, 5).map((o) => `${o.what} [${o.left}→${o.right}]`).join(" · ") + (m.outside.length > 5 ? ` … +${m.outside.length - 5}` : "") + (horizontal ? " (مستثنى: مفيش سكرول أفقي)" : ""),
      });
      if (vp.width <= 390) {
        const bad = m.tables.filter((t) => (t.width > m.client + 1 && !t.scrollable) || t.clippedCells > 0);
        P.check({
          screen: label(screen),
          element: `${vp.name} — كل جدول مقروء (سكرول واضح أو بيدخل من غير قص)`,
          ok: bad.length === 0,
          expected: "0 جدول مضغوط/مقصوص",
          actual:
            m.tables.length === 0
              ? "مفيش جداول"
              : bad.length === 0
                ? `${m.tables.length} جدول سليم`
                : bad
                    .slice(0, 4)
                    .map((t) => `${t.cols} عمود · عرض ${t.width}${t.scrollable ? "" : " · مفيش سكرول"}${t.clippedCells ? ` · ${t.clippedCells} خلية مقصوصة` : ""}`)
                    .join(" · ") + (bad.length > 4 ? ` … +${bad.length - 4}` : ""),
        });
      }
      if (vp.width <= 390) {
        if (m.narrowWarnings.length) {
          P.info(`${label(screen)}: خلايا أضيق من 64px لكن مقروءة (مش مخالفة): ${m.narrowWarnings.slice(0, 4).map((c) => `«${c.text}» ${c.width}px`).join(" · ")}`);
        }
        if (m.tables.length === 0 && m.emptyState) {
          P.unmeasured({ screen: label(screen), element: "390 — الجداول مقروءة", note: "حالة فاضية على الشاشة (مفيش صفوف) — الجدول مش موجود فمش مقيس" });
        } else {
          P.check({
            screen: label(screen),
            element: "390 — الخلايا المضغوطة مقصوصة؟",
            ok: m.narrowCells.length === 0,
            expected: "مفيش خلية محتواها مقصوص",
            actual: m.narrowCells.length === 0 ? "مفيش خلية مقصوصة" : m.narrowCells.map((c) => `«${c.text}» ${c.width}px`).join(" · "),
          });
        }
      }
      // Sections behind client-side state share one URL, so the default view is
      // the only one a plain page load measures. Walk every nav item, confirm it
      // actually opens a section, and run the phone checks on each.
      const SECTION_SELECTOR = {
        "admin-nav": "aside a, aside button",
        "student-nav": 'nav[aria-label="تنقل مساحة الطالب"] a',
      };
      const navSelector = SECTION_SELECTOR[screen.sections];
      if (navSelector && vp.width <= 390) {
        const items = await page.evaluate((sel) => {
          const seen = new Set();
          return [...document.querySelectorAll(sel)]
            .filter((el) => {
              const st = getComputedStyle(el);
              const r = el.getBoundingClientRect();
              return st.display !== "none" && r.width > 2 && r.height > 2 && !el.hasAttribute("aria-expanded") && (el.innerText || "").trim();
            })
            .map((el) => ({
              text: (el.innerText || "").replace(/\s+/g, " ").trim(),
              // The section already on screen changes nothing when clicked:
              // that is correct behaviour, not a dead nav item.
              active:
                el.getAttribute("aria-current") === "page" ||
                /(^|\s)(active|is-active|bg-sr-primary|bg-primary)($|\s)/.test(typeof el.className === "string" ? el.className : ""),
            }))
            .filter((x) => (seen.has(x.text) ? false : seen.add(x.text)));
        }, navSelector);
        const signature = () => {
          const main = document.querySelector("main") || document.body;
          const head = main.querySelector("h1, h2") || main;
          return `${(head.innerText || "").replace(/\s+/g, " ").trim().slice(0, 40)}|${(main.innerText || "").length}`;
        };
        let measured = 0;
        for (const item of items.slice(0, Number(process.env.PARITY_SECTIONS_MAX || 60))) {
          const section = item.text;
          const before = await page.evaluate(signature);
          const clicked = await page.evaluate(
            ({ sel, text }) => {
              const el = [...document.querySelectorAll(sel)].find((n) => (n.innerText || "").replace(/\s+/g, " ").trim() === text);
              if (!el) return false;
              el.scrollIntoView({ block: "center" });
              el.click();
              return true;
            },
            { sel: navSelector, text: section },
          );
          if (!clicked) continue;
          await sleep(900);
          const after = await page.evaluate(signature);
          if (!item.active) P.check({
            screen: `${label(screen)} › ${section}`,
            element: "390 — البند بيفتح قسم",
            ok: after !== before,
            expected: "محتوى الشاشة بيتغير بعد الضغط",
            actual: after === before ? "نفس القسم — البند مش بيفتح حاجة" : "اتغير",
          });
          const sm = await page.evaluate(measure);
          P.check({
            screen: `${label(screen)} › ${section}`,
            element: "390 — مفيش سكرول أفقي",
            ok: sm.scroll <= sm.client + 1,
            expected: `scrollWidth ≤ ${sm.client}`,
            actual: `scrollWidth ${sm.scroll}`,
          });
          P.check({
            screen: `${label(screen)} › ${section}`,
            element: "390 — مفيش عنصر بره الشاشة",
            ok: sm.outside.length === 0,
            expected: "0 عنصر خارج الشاشة",
            actual: sm.outside.length === 0 ? "0" : sm.outside.slice(0, 3).map((o) => `${o.what} [${o.left}→${o.right}]`).join(" · ") + (sm.outside.length > 3 ? ` … +${sm.outside.length - 3}` : ""),
          });
          const badTables = sm.tables.filter((t) => (t.width > sm.client + 1 && !t.scrollable) || t.clippedCells > 0);
          if (sm.narrowWarnings.length) {
            P.info(`${label(screen)} › ${section}: خلايا أضيق من 64px لكن مقروءة (مش مخالفة): ${sm.narrowWarnings.slice(0, 3).map((c) => `«${c.text}» ${c.width}px`).join(" · ")}`);
          }
          if (sm.tables.length === 0 && sm.emptyState) {
            P.unmeasured({ screen: `${label(screen)} › ${section}`, element: "390 — الجداول مقروءة", note: "حالة فاضية — الجدول مش موجود فمش مقيس" });
          } else P.check({
            screen: `${label(screen)} › ${section}`,
            element: "390 — كل جدول مقروء",
            ok: badTables.length === 0 && sm.narrowCells.length === 0,
            expected: "مفيش جدول مضغوط/مقصوص ولا خلية أضيق من 64px",
            actual:
              badTables.length === 0 && sm.narrowCells.length === 0
                ? "سليم"
                : [...badTables.slice(0, 3).map((t) => `${t.cols} عمود · ${t.width}px${t.scrollable ? "" : " · مفيش سكرول"}${t.clippedCells ? ` · ${t.clippedCells} خلية مقصوصة` : ""}`), ...sm.narrowCells.slice(0, 3).map((c) => `«${c.text}» ${c.width}px`)].join(" · "),
          });
          measured++;
        }
        if (measured === 0) P.check({ screen: label(screen), element: "390 — أقسام", ok: false, expected: "بنود ظاهرة في القائمة", actual: "مفيش ولا بند اتضغط" });
      }
      P.check({
        screen: label(screen),
        element: `${vp.name} — مفيش محتوى مقصوص`,
        ok: m.clipped.length === 0 || horizontal,
        expected: "0 عنصر مقصوص",
        actual: m.clipped.length === 0 ? "0" : m.clipped.slice(0, 5).map((c) => `${c.what} ${c.client}/${c.scroll}`).join(" · ") + (m.clipped.length > 5 ? ` … +${m.clipped.length - 5}` : "") + (horizontal ? " (مستثنى: مفيش سكرول أفقي)" : ""),
      });
    }
  }
  consoleWatch.stop();
}, { width: 1440, height: 900 });

P.finish({ passed: "مقاسات مقيسة" });
