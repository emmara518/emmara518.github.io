/**
 * P4 — ليبل الحقول: كل ليبل على الفورم بنفس نص المرجع على الفورم المقابل.
 *
 * الترتيب لازم يطابق كمان: بنقارن الليبلز كـsubsequence مرتّب، فالليبل
 * المفقود أو اللي اتحرك من مكانه بيطلع بالاسم.
 *
 *   BASE=http://localhost:3000 node scripts/gates/parity-p4-labels.mjs
 */
import { gate, loadSpec, withPage, openScreen, watchConsole, norm, screensWith, label } from "./lib/parity.mjs";

const P = gate("P4", "ليبل الحقول — نفس النصوص على الفورم المقابل");
const spec = loadSpec();
const screens = screensWith(spec, "forms");
if (screens.length === 0) {
  P.unmeasured({ screen: "—", element: "فورمات", note: "مفيش فورم مقيس في الـspec" });
  P.finish({ passed: "spec لفورمات الشاشات" });
}

const collect = () =>
  [...document.querySelectorAll("form")].map((form) => {
    let el = form;
    let caption = "";
    for (let i = 0; i < 5 && el; i++, el = el.parentElement) {
      const h = el.querySelector("h1, h2, h3, h4, legend, [role=heading]");
      if (h && (h.innerText || "").trim()) { caption = (h.innerText || "").replace(/\s+/g, " ").trim(); break; }
    }
    const labels = [];
    for (const l of form.querySelectorAll("label")) {
      const style = getComputedStyle(l);
      if (style.display === "none" || style.visibility === "hidden") continue;
      const text = (l.innerText || "").replace(/\s+/g, " ").trim();
      if (text) labels.push(text);
    }
    for (const f of form.querySelectorAll("[aria-label]")) {
      if (f.matches("input, select, textarea") && !f.closest("label")) {
        const text = (f.getAttribute("aria-label") || "").trim();
        if (text) labels.push(text);
      }
    }
    return { caption, labels, fields: form.querySelectorAll("input, select, textarea").length };
  });

await withPage(async (page) => {
  const consoleWatch = watchConsole(page);
  for (const screen of screens) {
    const opened = await openScreen(page, screen, { console: consoleWatch });
    if (opened.missingLogin) {
      P.unmeasured({ screen: label(screen), element: "فورمات", note: `دخول ${screen.role} مش متاح` });
      continue;
    }
    const forms = await page.evaluate(collect);
    for (const wanted of screen.forms) {
      const expected = (wanted.labels || []).map(norm);
      if (!wanted.verified || expected.length === 0) {
        P.unmeasured({ screen: label(screen), element: `فورم ${wanted.caption || wanted.id}`, note: wanted.source ? `لسه مش مقيس — المصدر: ${wanted.source}` : "ليبلز الفورم مش مقيسة" });
        continue;
      }
      const found =
        forms.find((f) => norm(f.caption).includes(norm(wanted.caption))) ||
        (wanted.index !== undefined ? forms[wanted.index] : forms[0]);
      if (!found) {
        P.check({ screen: label(screen), element: `فورم ${wanted.caption || wanted.id}`, ok: false, expected, actual: forms.map((f) => f.caption || "(بدون عنوان)"), note: "الفورم نفسه مش موجود في الشاشة" });
        continue;
      }
      const got = found.labels.map(norm);
      // Ordered subsequence: every reference label must appear, in order.
      let cursor = 0;
      const missing = [];
      for (const want of expected) {
        const at = got.indexOf(want, cursor);
        if (at === -1) missing.push(want);
        else cursor = at + 1;
      }
      const extras = got.filter((g) => !expected.includes(g));
      P.check({
        screen: label(screen),
        element: `فورم ${wanted.caption || wanted.id} — ${expected.length} ليبل`,
        ok: missing.length === 0,
        expected,
        actual: got,
        note: missing.length
          ? `ناقص أو مش في مكانه: ${missing.map((m) => `«${m}»`).join("، ")}`
          : extras.length
            ? `زائد عن المرجع (مش مانع): ${extras.map((e) => `«${e}»`).join("، ")}`
            : `${found.fields} حقل`,
      });
      if (missing.length === 0 && extras.length > 0) P.info(`${label(screen)} · ${wanted.caption || wanted.id}: ليبلز زايدة عن المرجع: ${extras.join(" · ")}`);
    }
  }
  consoleWatch.stop();
}, { width: 1440, height: 900 });

P.finish({ passed: "فورمات مقيسة" });
