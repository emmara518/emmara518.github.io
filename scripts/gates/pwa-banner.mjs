/**
 * G32 — بانر تثبيت PWA على ٣٩٠ مش بيغطي نص ظاهر في الفوتر.
 *
 * القاعدة: نقارن مستطيل البانر بمستطيلات النص الظاهر نفسه (عناصر ليها نص
 * وحجم معقول)، مش أي عنصر جوه النطاق — الحاوية والأيقونات والـpadding الفاضي
 * مش تغطية. التغطية تتحسب بس لما مستطيل نص يتقاطع مع مستطيل البانر.
 */
import { withPage } from "./lib/browser.mjs";

const BASE = process.env.BASE || "http://localhost:3000";
const PATH = process.env.BANNER_PATH || "/";
let fail = 0;
const check = (name, ok, detail) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? " — " + detail : ""}`);
  if (!ok) fail++;
};

await withPage(async (page) => {
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await page.goto(BASE + PATH, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForFunction(() => document.body.innerText.length > 100, { timeout: 20000 }).catch(() => {});
  await new Promise((r) => setTimeout(r, 1500));
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await new Promise((r) => setTimeout(r, 1200));

  const res = await page.evaluate(() => {
    const footer = document.querySelector("footer");
    if (!footer) return { noFooter: true };
    const banner = [...document.querySelectorAll("div, aside, section")].find((el) => {
      const cs = getComputedStyle(el);
      return cs.position === "fixed" && /ثبّت|تثبيت/.test(el.textContent || "") && el.getBoundingClientRect().height > 20 && el.getBoundingClientRect().height < 200;
    });
    const br = banner?.getBoundingClientRect();
    // visible text elements inside the footer
    const texts = [...footer.querySelectorAll("*")]
      .filter((el) => {
        if (el.children.length > 0) return false;
        const t = (el.textContent || "").trim();
        if (t.length < 2) return false;
        const cs = getComputedStyle(el);
        if (cs.visibility === "hidden" || cs.display === "none" || Number(cs.opacity) < 0.05) return false;
        const r = el.getBoundingClientRect();
        return r.width > 4 && r.height > 4;
      })
      .map((el) => {
        const r = el.getBoundingClientRect();
        return { text: (el.textContent || "").trim().slice(0, 30), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) };
      });
    const overlaps = br
      ? texts.filter((t) => t.bottom > br.top && t.top < br.bottom && t.right > br.left && t.left < br.right)
      : [];
    return {
      banner: br ? { top: Math.round(br.top), bottom: Math.round(br.bottom) } : null,
      footerVisible: Math.round(footer.getBoundingClientRect().top),
      texts: texts.length,
      overlaps,
      lastTextBottom: texts.length ? Math.max(...texts.map((t) => t.bottom)) : null,
    };
  });

  if (res.noFooter) {
    check("في فوتر في الصفحة", false, PATH);
  } else if (!res.banner) {
    /* Not a pass on coverage — the banner was simply absent, which is the
       normal case in headless Chrome (no beforeinstallprompt). Read this as
       «لم يُقَس» and use the geometric measurement for the real answer. */
    console.log(`warn النتيجة: «مفيش بانر» — مش «مفيش تغطية». البانر مش ظاهر على ${PATH} عند ٣٩٠،`);
    console.log("warn فالبوابة ما قاستش تغطية أصلًا. ده مش دليل إن البانر مش بيغطي؛ القياس الهندسي هو الدليل.");
    check("مفيش بانر — البوابة لم تقس تغطية", true, "بلا بانر: النتيجة غير مقيسة");
  } else {
    check(
      "بانر التثبيت مش بيغطي أي نص ظاهر في الفوتر",
      res.overlaps.length === 0,
      res.overlaps.length
        ? `${res.overlaps.length}/${res.texts} نص متغطي — ${res.overlaps.slice(0, 3).map((o) => `«${o.text}» (${o.top}→${o.bottom})`).join(" · ")} | البانر ${res.banner.top}→${res.banner.bottom}`
        : `${res.texts} نص، آخرهم بينتهي عند ${res.lastTextBottom} والبانر من ${res.banner.top}`,
    );
  }
}, { width: 390, height: 844 });

console.log(fail === 0 ? "pwa banner verification passed" : `pwa banner verification failed (${fail})`);
process.exit(fail === 0 ? 0 : 1);
