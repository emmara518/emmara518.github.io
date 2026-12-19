/**
 * P2 — كل شاشة تفتح: كل مسار في الـspec بيرندر بـ200، وفيه محتوى، ومفيش
 * خطأ كونسول ولا شاشة خطأ — وبعدها زحف على كل لينك داخلي في المنصة عشان
 * أي 404 أو لينك ميت يطلع بالمسار بتاعه.
 *
 *   BASE=http://localhost:3000 DEMO_USER_PASSWORD=... node scripts/gates/parity-p2-screens.mjs
 */
import { gate, loadSpec, withPage, openScreen, watchConsole, BASE, label, applyRole } from "./lib/parity.mjs";

const P = gate("P2", "كل شاشة تفتح — مفيش 404 ومفيش خطأ كونسول");
const spec = loadSpec();
const screens = spec.screens.filter((s) => s.path);
const CRAWL_CAP = Number(process.env.PARITY_CRAWL || 60);
const ERROR_MARKERS = [/Application error/i, /Internal Server Error/i, /Unhandled Runtime Error/i, /This page could not be found/i, /حدث خطأ غير متوقع/];

if (screens.length === 0) {
  P.unmeasured({ screen: "—", element: "مسارات", note: "الـspec مفيهوش ولا مسار" });
  P.finish({ passed: "spec للمسارات" });
}

await withPage(async (page) => {
  const consoleWatch = watchConsole(page);
  const crawled = new Map();

  const BRANCH = process.env.PARITY_BRANCH || "";
  const judge = async (path, role, { declared = false, want = 200 } = {}) => {
    const screen = { path, role };
    const opened = await openScreen(page, screen, { console: consoleWatch });
    if (opened.navigateFailed) {
      P.check({ screen: path, element: `يرندر (${role})`, ok: false, expected: "200", actual: `فشل التنقّل: ${(opened.errors[0] || "").slice(0, 120)}` });
      return null;
    }
    if (opened.missingLogin) {
      P.unmeasured({ screen: path, element: "فتح الشاشة", note: `دخول ${role} مش متاح` });
      return null;
    }
    const body = await page.evaluate(() => ({
      text: (document.body.innerText || "").replace(/\s+/g, " ").trim(),
      marker: /Application error|Internal Server Error|Unhandled Runtime Error|This page could not be found/i.test(document.body.innerText || ""),
      title: document.title,
    }));
    const markerHit = ERROR_MARKERS.find((re) => re.test(body.text));
    const okStatus = opened.status === want;
    if (want === 404) {
      P.check({
        screen: path,
        element: `404 مقصودة (${role})`,
        ok: okStatus,
        expected: "404",
        actual: String(opened.status),
      });
      return null;
    }
    P.check({
      screen: path,
      element: `يرندر (${role})`,
      ok: okStatus && !markerHit && body.text.length > 40 && opened.errors.length === 0,
      expected: "200 · محتوى · مفيش خطأ كونسول",
      actual: `${opened.status} · ${body.text.length} حرف · ${opened.errors.length} خطأ${markerHit ? ` · شاشة خطأ: ${markerHit.source}` : ""}${opened.failedRequests?.length ? ` · طلبات فاشلة: ${opened.failedRequests.slice(0, 3).join(" | ")}` : ""}${opened.errors[0] ? ` · ${opened.errors[0].slice(0, 120)}` : ""}`,
      note: declared ? undefined : "لينك داخلي اتزحف له من شاشة تانية",
    });
    if (!okStatus) return null;
    const links = await page.evaluate(() =>
      [...document.querySelectorAll("a[href]")]
        .map((a) => a.getAttribute("href"))
        .filter((h) => h && h.startsWith("/") && !h.startsWith("//") && !h.startsWith("/api/")),
    );
    return links;
  };

  for (const screen of screens) {
    // Some screens are one branch's work and the other branches inherit them
    // after the merge: a 404 there is expected, not a defect (owner, 2026-12-18).
    if (screen.only_on && BRANCH && !screen.only_on.includes(BRANCH)) {
      P.info(`${screen.path}: مستثنى على ${BRANCH} — ${screen.only_on.join(" / ")} بس`);
      continue;
    }
    const links = await judge(screen.path, screen.role || "guest", { declared: true, want: screen.status || 200 });
    if (!links) continue;
    const role = screen.role || "guest";
    if (!crawled.has(role)) crawled.set(role, new Set([screen.path]));
    for (const link of links) {
      const path = link.split("#")[0].split("?")[0];
      if (!path || crawled.get(role).has(path)) continue;
      crawled.get(role).add(path);
    }
  }

  for (const [role, paths] of crawled) {
    let count = 0;
    for (const path of paths) {
      if (count >= CRAWL_CAP) {
        P.info(`الزحف اتوقف عند ${CRAWL_CAP} مسار لدور ${role} — الباقي ${paths.size - count}`);
        break;
      }
      if (screens.some((s) => s.path === path && (s.role || "guest") === role)) continue;
      count++;
      await judge(path, role);
    }
  }
  /* ── Critical texts ──────────────────────────────────────────────────────
     A line that was fixed once must not come back. On 2026-12-19 a merge
     resolution restored an older version of a page twice in one day
     («أحدث الكورسات» and «شوف اشتراكاتك»), so the exact words the reference
     uses are checked here, on the page and with the role that sees them. */
  const CRITICAL_TEXTS = [
    { path: "/years/sec-2", role: "student", texts: ["أحدث الكورسات", "شوف اشتراكاتك"] },
    { path: "/register", role: "guest", texts: ["أنشئ حسابك الآن"] },
  ];
  for (const entry of CRITICAL_TEXTS) {
    const opened = await openScreen(page, { path: entry.path, role: entry.role }, { console: consoleWatch });
    if (opened.missingLogin) {
      P.unmeasured({ screen: entry.path, element: "نصوص حرجة", note: `دخول ${entry.role} مش متاح` });
      continue;
    }
    const text = await page.evaluate(() => (document.body.innerText || "").replace(/\s+/g, " "));
    for (const wanted of entry.texts) {
      const found = text.includes(wanted);
      P.check({
        screen: entry.path,
        element: `نص حرج «${wanted}» (${entry.role})`,
        ok: found,
        expected: wanted,
        actual: found ? "موجود" : "مفقود — رجع لنسخة قديمة",
        note: found ? undefined : "سطر اتصلح قبل كده ورجع؛ ده اللي البوابة دي بتمنعه",
      });
    }
  }

  consoleWatch.stop();
}, { width: 1440, height: 900 });

P.finish({ passed: "مسارات مقيسة" });
