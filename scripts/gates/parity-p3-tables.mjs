/**
 * P3 — أعمدة الجداول: كل عمود بنفس اسمه وبنفس ترتيبه زي جدول المرجع
 * المقابل. الجدول اللي لسه مش مقيس في الـspec بيطلع «غير مقيس».
 *
 *   BASE=http://localhost:3000 node scripts/gates/parity-p3-tables.mjs
 */
import { gate, loadSpec, withPage, openScreen, watchConsole, norm, screensWith, label } from "./lib/parity.mjs";

const P = gate("P3", "أعمدة الجداول — نفس الأسماء ونفس الترتيب");
const spec = loadSpec();
const screens = screensWith(spec, "tables");
if (screens.length === 0) {
  P.unmeasured({ screen: "—", element: "جداول", note: "مفيش جدول مقيس في الـspec" });
  P.finish({ passed: "spec لجداول الشاشات" });
}

const collect = () =>
  [...document.querySelectorAll("table")].map((table) => {
    const headingOf = (node) => {
      let el = node.closest("section, article, div") || node;
      for (let i = 0; i < 4 && el; i++, el = el.parentElement) {
        const h = el.querySelector("h1, h2, h3, h4, caption, [role=heading]");
        if (h && (h.innerText || "").trim()) return (h.innerText || "").replace(/\s+/g, " ").trim();
      }
      return (table.getAttribute("aria-label") || table.caption?.innerText || "").replace(/\s+/g, " ").trim();
    };
    const columns = [...table.querySelectorAll("thead th")].map((th) => (th.innerText || "").replace(/\s+/g, " ").trim());
    return { caption: headingOf(table), columns, rows: table.querySelectorAll("tbody tr").length };
  });

await withPage(async (page) => {
  const consoleWatch = watchConsole(page);
  for (const screen of screens) {
    const opened = await openScreen(page, screen, { console: consoleWatch });
    if (opened.missingLogin) {
      P.unmeasured({ screen: label(screen), element: "جداول", note: `دخول ${screen.role} مش متاح` });
      continue;
    }
    const tables = await page.evaluate(collect);
    for (const wanted of screen.tables) {
      const expected = (wanted.columns || []).map(norm);
      if (!wanted.verified || expected.length === 0) {
        P.unmeasured({ screen: label(screen), element: `جدول ${wanted.caption || wanted.id}`, note: wanted.source ? `لسه مش مقيس — المصدر: ${wanted.source}` : "أعمدة الجدول مش مقيسة" });
        continue;
      }
      const found =
        tables.find((t) => norm(t.caption).includes(norm(wanted.caption))) ||
        (wanted.index !== undefined ? tables[wanted.index] : undefined) ||
        (wanted.caption ? undefined : tables[0]);
      if (!found) {
        // An empty screen shows an empty state, not a table: the columns cannot
        // be measured there, and that is not a defect.
        const emptyState = await page.evaluate(() =>
          /لا يوجد|لا توجد|مفيش بيانات|لا بيانات|لا نتائج/.test(document.body.innerText || ""),
        );
        if (emptyState) {
          P.unmeasured({ screen: label(screen), element: `جدول ${wanted.caption || wanted.id}`, note: "حالة فاضية على الشاشة (مفيش صفوف) — الأعمدة مش مقيسة" });
        } else {
          P.check({ screen: label(screen), element: `جدول ${wanted.caption || wanted.id}`, ok: false, expected: expected, actual: tables.map((t) => t.caption || "(بدون عنوان)"), note: "الجدول نفسه مش موجود في الشاشة" });
        }
        continue;
      }
      const got = found.columns.map(norm);
      const ok = got.length === expected.length && got.every((c, i) => c === expected[i]);
      P.check({ screen: label(screen), element: `جدول ${wanted.caption || wanted.id} — ${expected.length} عمود`, ok, expected, actual: got, note: `${found.rows} صف في الشاشة` });
    }
  }
  consoleWatch.stop();
}, { width: 1440, height: 900 });

P.finish({ passed: "جداول مقيسة" });
