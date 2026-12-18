/**
 * P6 — الستايل بالقياس: قيم computed styles للمراتكز اللي في الـspec
 * (كارت، زر أساسي، خلفية الصفحة…) بنفس قيم المرجع، بالقياس مش بالنظر.
 *
 * زيادة على المراتكز، البوابة بتعمل مسح للوحة الألوان والأنصاف والظلال
 * الظاهرة في الشاشة وتقول اللي خارج توكنز المرجع — مسح استرشادي (info)،
 * واللي بيوقف الدمج هو المراتكز.
 *
 *   BASE=http://localhost:3000 node scripts/gates/parity-p6-styles.mjs
 */
import {
  gate, loadSpec, withPage, openScreen, watchConsole, norm, screensWith, label,
  sameColor, sameShadow, px, quote,
} from "./lib/parity.mjs";

const P = gate("P6", "الستايل بالقياس — نفس قيم computed styles");
const spec = loadSpec();
const screens = screensWith(spec, "styles");
if (screens.length === 0) {
  P.unmeasured({ screen: "—", element: "ستايل", note: "مفيش مرتكز ستايل مقيس في الـspec" });
  P.finish({ passed: "spec للستايل" });
}

const readAnchor = ({ selector, props }) => {
  const els = [...document.querySelectorAll(selector)].filter((el) => {
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return s.display !== "none" && s.visibility !== "hidden" && r.width > 1 && r.height > 1;
  });
  const el = els[0];
  if (!el) return null;
  const s = getComputedStyle(el);
  const out = {};
  for (const key of Object.keys(props)) {
    out[key] =
      key === "fontFamily"
        ? s.fontFamily.split(",")[0].replace(/["']/g, "").trim()
        : s[key];
  }
  return { tag: el.tagName.toLowerCase(), cls: String(el.className).slice(0, 80), computed: out, matches: els.length };
};

const sweep = () => {
  const backgrounds = new Map();
  const radii = new Map();
  const shadows = new Map();
  const bump = (map, value) => map.set(value, (map.get(value) || 0) + 1);
  for (const el of document.querySelectorAll("body *")) {
    const s = getComputedStyle(el);
    if (s.display === "none" || s.visibility === "hidden") continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    const hasBox = s.backgroundColor !== "rgba(0, 0, 0, 0)" || s.borderTopWidth !== "0px" || s.boxShadow !== "none";
    if (!hasBox) continue;
    if (s.backgroundColor !== "rgba(0, 0, 0, 0)") bump(backgrounds, s.backgroundColor);
    if (s.borderRadius !== "0px") bump(radii, s.borderRadius);
    if (s.boxShadow !== "none") bump(shadows, s.boxShadow);
  }
  const top = (map, n = 8) => [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
  return { backgrounds: top(backgrounds), radii: top(radii), shadows: top(shadows) };
};

const verdict = (key, expected, actual, tolerance) => {
  if (expected === undefined) return true;
  if (key.endsWith("Color") || key === "backgroundColor" || key === "color") return sameColor(actual, expected, tolerance ?? 2);
  if (key === "boxShadow") return sameShadow(actual, expected, 1);
  if (key === "borderRadius" || key === "fontSize") return Math.abs(px(actual) - px(expected)) <= 0.6;
  if (key === "fontFamily") return norm(actual).toLowerCase() === norm(expected).toLowerCase();
  if (key === "borderTopWidth") return Math.abs(px(actual) - px(expected)) <= 0.3;
  return norm(actual) === norm(expected);
};

await withPage(async (page) => {
  const consoleWatch = watchConsole(page);
  for (const screen of screens) {
    const opened = await openScreen(page, screen, { console: consoleWatch });
    if (opened.missingLogin) {
      P.unmeasured({ screen: label(screen), element: "ستايل", note: `دخول ${screen.role} مش متاح` });
      continue;
    }
    for (const anchor of screen.styles) {
      if (anchor.verified === false) {
        P.unmeasured({ screen: label(screen), element: anchor.element, note: anchor.source ? `لسه مش مقيس — ${anchor.source}` : "مش مقيس" });
        continue;
      }
      const found = await page.evaluate(readAnchor, { selector: anchor.selector, props: anchor.props || {} });
      if (!found) {
        P.check({ screen: label(screen), element: anchor.element, ok: false, expected: anchor.selector, actual: "مفيش عنصر مطابق ظاهر", note: "المرتكز نفسه مش موجود" });
        continue;
      }
      const bad = Object.entries(anchor.props || {}).filter(([key, want]) => !verdict(key, want, found.computed[key], anchor.tolerance));
      P.check({
        screen: label(screen),
        element: `${anchor.element} — ${found.tag}${found.matches > 1 ? ` (×${found.matches})` : ""}`,
        ok: bad.length === 0,
        expected: bad.length ? Object.fromEntries(bad.map(([k, v]) => [k, v])) : anchor.props,
        actual: bad.length ? Object.fromEntries(bad.map(([k]) => [k, found.computed[k]])) : found.computed,
        note: bad.length ? `الـselector: ${anchor.selector}` : undefined,
      });
    }

    const palette = await page.evaluate(sweep);
    const allowed = spec.tokens || {};
    const offPalette = (list, allowedList) =>
      allowedList ? list.filter(([value]) => !allowedList.some((a) => (value.includes("rgb") || value.includes("#") ? sameColor(value, a, 2) : norm(value) === norm(a)))) : [];
    const offBg = offPalette(palette.backgrounds, allowed.backgrounds);
    const offRadius = offPalette(palette.radii, allowed.radii);
    const offShadow = offPalette(palette.shadows, allowed.shadows);
    if (allowed.backgrounds || allowed.radii || allowed.shadows) {
      P.info(
        `${label(screen)}: خارج لوحة المرجع — خلفيات ${offBg.length}${offBg.length ? ` (${offBg.slice(0, 4).map(([v, n]) => `${v}×${n}`).join(", ")})` : ""} · أنصاف ${offRadius.length}${offRadius.length ? ` (${offRadius.slice(0, 4).map(([v, n]) => `${v}×${n}`).join(", ")})` : ""} · ظلال ${offShadow.length}`,
      );
    }
  }
  consoleWatch.stop();
}, { width: 1440, height: 900 });

P.finish({ passed: "مراتكز ستايل مقيسة" });
