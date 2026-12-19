/**
 * P1 — الأسماء والترتيب: كل قائمة (سايدبار أو هيدر) بنفس نصوص المرجع
 * وبنفس ترتيبه، عنصرًا بعنصر.
 *
 * المتوقع مقيس من المرجع نفسه (انظر parity/spec/parity.json). قائمة لسه
 * مش مقيسة بتطلع «غير مقيس» وبتخلي البوابة exit 2، مش خضراء.
 *
 *   BASE=http://localhost:3000 node scripts/gates/parity-p1-nav.mjs
 */
import { gate, loadSpec, withPage, openScreen, watchConsole, norm, screensWith, label } from "./lib/parity.mjs";

const P = gate("P1", "الأسماء والترتيب — بنود السايدبار والقوائم");
const spec = loadSpec();
const screens = screensWith(spec, "nav");
if (screens.length === 0) {
  P.unmeasured({ screen: "—", element: "قوائم", note: "مفيش شاشة في الـspec محدّد لها قائمة" });
  P.finish({ passed: "spec للقوائم" });
}

await withPage(async (page) => {
  const consoleWatch = watchConsole(page);
  for (const screen of screens) {
    const navDef = spec.navs[screen.nav];
    const expected = (navDef?.items || []).map(norm);
    if (!navDef || !navDef.verified || expected.length === 0) {
      P.unmeasured({
        screen: label(screen),
        element: `قائمة ${screen.nav}`,
        note: navDef?.source ? `لسه مش مقيسة — المصدر المطلوب: ${navDef.source}` : "مفيش تعريف للقائمة في الـspec",
      });
      continue;
    }

    const opened = await openScreen(page, screen, { console: consoleWatch });
    if (opened.missingLogin) {
      P.unmeasured({ screen: label(screen), element: `قائمة ${screen.nav}`, note: `دخول ${screen.role} مش متاح (مفيش باسورد تجريبي)` });
      continue;
    }

    // The shell mounts its top bar after hydration: wait for the container
    // instead of calling it missing at 400ms (that produced a false red once).
    for (let i = 0; i < 20; i++) {
      const ready = await page.evaluate((sel) => Boolean(document.querySelector(sel)), navDef.selector || "nav");
      if (ready) break;
      await new Promise((r) => setTimeout(r, 250));
    }
    const exclude = (navDef.exclude || []).map((x) => x.toLowerCase());
    const actual = await page.evaluate((selector, exclude) => {
      const roots = [...document.querySelectorAll(selector)];
      const root = roots.find((el) => el.offsetParent !== null) || roots[0];
      if (!root) return null;
      const out = [];
      const seen = new Set();
      for (const el of root.querySelectorAll("a, button, [role=button]")) {
        const style = getComputedStyle(el);
        if (style.display === "none" || style.visibility === "hidden") continue;
        const text = (el.innerText || "").replace(/\s+/g, " ").trim();
        if (!text) continue;
        if (exclude.includes(text.toLowerCase())) continue;
        const key = text + "|" + (el.getAttribute("href") || "");
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(text);
      }
      return out;
    }, navDef.selector || "nav", exclude);

    if (actual === null) {
      P.check({ screen: label(screen), element: `قائمة ${screen.nav}`, ok: false, expected: navDef.selector, actual: "مفيش عنصر بالـselector", note: "القائمة نفسها مش موجودة في الصفحة" });
      continue;
    }
    /* Declared extras: an item we add on purpose, recorded in the spec with a
       reason (owner decision). The comparison stays literal for everything the
       reference has; an undeclared extra is still a defect. */
    const extras = (navDef.ours_extra || []).map((e) => norm(e.item || e));
    const got = actual.map(norm).filter((t) => !extras.includes(t));
    if (extras.length) {
      const present = actual.map(norm).filter((t) => extras.includes(t));
      console.log(`info ${label(screen)} · استثناءات معلنة: ${present.join(" · ") || "مفيش"} (${(navDef.ours_extra || []).map((e) => e.why || "").filter(Boolean).join(" | ")})`);
    }
    const ok = got.length === expected.length && got.every((t, i) => t === expected[i]);
    P.check({
      screen: label(screen),
      element: `قائمة ${screen.nav} — ${expected.length} بند`,
      ok,
      expected,
      actual: got,
      note: ok ? undefined : "الترتيب والنص لازم يطابقوا المرجع حرفيًا",
    });
  }
  consoleWatch.stop();
}, { width: 1440, height: 900 });

P.finish({ passed: "قوائم مقيسة من المرجع" });
