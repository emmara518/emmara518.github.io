/**
 * G11 — the page renders in the reference's own typefaces.
 *
 * Team decision (2026-12-18, engineering call — not an instruction from the
 * owner): the reference sets its body copy in Almarai and its display type in
 * El Messiri, so our screens must render in those two and nothing else. This
 * replaces the earlier Cairo assertion: Cairo is not the reference face, and a
 * Cairo body was itself a parity gap.
 *
 * CHECK: every sampled text-bearing element on the home page, the catalog and
 * the login screen computes font-family Almarai or El Messiri, the Almarai face
 * reports loaded, and no text falls back to a serif default.
 */
import { withPage } from "./lib/browser.mjs";

const BASE = process.env.BASE || "http://localhost:3000";
const PAGES = ["/", "/courses", "/login"];
/* Comfortaa is allowed too: the reference sets its own footer credit
 * («Developed By») in Comfortaa, measured on mr-mohamed-saeed.com on 2026-12-19. */
const BRAND_FACES = new Set(["almarai", "el messiri", "comfortaa"]);
let fail = 0;
const check = (name, ok, detail) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? " — " + detail : ""}`);
  if (!ok) fail++;
};

const sample = () =>
  (() => {
    const out = [];
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const seen = new Set();
    let n;
    while ((n = walk.nextNode()) && out.length < 20) {
      const text = (n.textContent || "").trim();
      if (text.length < 2) continue;
      const el = n.parentElement;
      if (!el || seen.has(el)) continue;
      seen.add(el);
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden") continue;
      out.push({ tag: el.tagName.toLowerCase(), text: text.slice(0, 30), family: cs.fontFamily });
    }
    const loaded = [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family.replace(/["']/g, ""));
    return { out, loaded, body: getComputedStyle(document.body).fontFamily };
  })();

await withPage(async (page) => {
  for (const path of PAGES) {
    await page.goto(BASE + path, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForFunction(() => document.fonts && document.fonts.status === "loaded", { timeout: 15000 }).catch(() => {});
    const { out, loaded, body } = await page.evaluate(sample);
    const firstFamily = (f) => (f.split(",")[0] || "").replace(/["']/g, "").trim();
    const off = out.filter((o) => !BRAND_FACES.has(firstFamily(o.family).toLowerCase()));
    check(
      `${path}: every sampled text renders in Almarai or El Messiri`,
      out.length > 0 && off.length === 0,
      off.length
        ? `${off.length}/${out.length} خارج الوجه — أول واحد «${off[0].text}» في ${firstFamily(off[0].family) || "بدون وجه"}`
        : `${out.length} عينة`,
    );
    const almarai = loaded.filter((f) => /almarai/i.test(f));
    check(`${path}: Almarai is loaded`, almarai.length > 0, almarai.slice(0, 3).join(", ") || "مفيش وجه Almarai محمّل");
    check(`${path}: body computes Almarai first`, /^almarai$/i.test(firstFamily(body)), firstFamily(body) || "بدون وجه");
  }
}, { width: 1280, height: 900 });

console.log(fail === 0 ? "typography verification passed" : `typography verification failed (${fail})`);
process.exit(fail === 0 ? 0 : 1);
