/**
 * P7 — الفورمات: كل حقل بخط سفلي زي المرجع (0/0/1/0)، مفيش input
 * ببورد كامل على الأربع جهات.
 *
 * المرجع مقيس: border-width 0px 0px 1px 0px، border-color #6b7280.
 *
 *   BASE=http://localhost:3000 node scripts/gates/parity-p7-forms.mjs
 */
import { gate, loadSpec, withPage, openScreen, watchConsole, px, screensWith, label } from "./lib/parity.mjs";

const P = gate("P7", "الفورمات — حقول بخط سفلي، مفيش بورد كامل");
const spec = loadSpec();
const screens = screensWith(spec, "underline");
if (screens.length === 0) {
  P.unmeasured({ screen: "—", element: "حقول", note: "مفيش شاشة محدّد لها فحص الفورمات" });
  P.finish({ passed: "spec للفورمات" });
}

const collect = () =>
  [...document.querySelectorAll("form input, form select, form textarea")].filter((el) => {
    if (el.type === "hidden" || el.type === "checkbox" || el.type === "radio") return false;
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return s.display !== "none" && s.visibility !== "hidden" && r.width > 1 && r.height > 1;
  }).map((el) => {
    const s = getComputedStyle(el);
    const label = el.closest("label")?.innerText || "";
    const name = el.getAttribute("name") || el.getAttribute("placeholder") || el.getAttribute("aria-label") || el.type;
    return {
      name: (label || name || "").replace(/\s+/g, " ").trim().slice(0, 40),
      tag: el.tagName.toLowerCase(),
      type: el.type || "",
      top: s.borderTopWidth, right: s.borderRightWidth, bottom: s.borderBottomWidth, left: s.borderLeftWidth,
      style: s.borderTopStyle,
      color: s.borderBottomColor,
      radius: s.borderRadius,
      background: s.backgroundColor,
    };
  });

await withPage(async (page) => {
  const consoleWatch = watchConsole(page);
  for (const screen of screens) {
    const opened = await openScreen(page, screen, { console: consoleWatch });
    if (opened.missingLogin) {
      P.unmeasured({ screen: label(screen), element: "حقول", note: `دخول ${screen.role} مش متاح` });
      continue;
    }
    const fields = await page.evaluate(collect);
    if (fields.length === 0) {
      P.check({ screen: label(screen), element: "حقول الفورم", ok: false, expected: "حقول ظاهرة", actual: "صفر حقل" });
      continue;
    }
    const boxed = fields.filter((f) => px(f.top) > 0 || px(f.right) > 0 || px(f.left) > 0);
    const noUnderline = fields.filter((f) => px(f.bottom) === 0);
    P.check({
      screen: label(screen),
      element: `${fields.length} حقل — خط سفلي بس`,
      ok: boxed.length === 0 && noUnderline.length === 0,
      expected: "borders 0/0/1/0 (خط سفلي)",
      actual: `مربّع كامل: ${boxed.length ? boxed.map((f) => `«${f.name}» ${f.top}/${f.right}/${f.bottom}/${f.left}`).join("، ") : "0"} · بدون خط سفلي: ${noUnderline.length ? noUnderline.map((f) => `«${f.name}»`).join("، ") : "0"}`,
    });
    const radii = [...new Set(fields.map((f) => f.radius).filter((r) => px(r) > 0))];
    if (radii.length) P.info(`${label(screen)}: نصف قطر على الحقول (المرجع 0px): ${radii.join(", ")}`);
    const colors = [...new Set(fields.map((f) => f.color))];
    if (colors.length) P.info(`${label(screen)}: لون الخط السفلي: ${colors.join(" · ")} (المرجع rgb(107, 114, 128))`);
  }
  consoleWatch.stop();
}, { width: 1440, height: 900 });

P.finish({ passed: "حقول مقيسة" });
