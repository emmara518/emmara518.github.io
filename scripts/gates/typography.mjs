/**
 * G11 — the brand typeface is the typeface the page actually renders in.
 *
 * Every loaded face (Cairo, Graphik Arabic, Baloo) sat unloaded because the
 * `--font-*-stack` tokens were never defined: `font-family: var(--font-ui-stack)`
 * was invalid at computed-value time, so text inherited the browser default —
 * Times New Roman on 224 of 225 text nodes on the home page.
 *
 * CHECK: reads getComputedStyle().fontFamily for the first 20 text-bearing
 * elements on each surface and requires none of them to be a serif default,
 * and requires the Arabic face to be loaded.
 */
import { withPage } from "./lib/browser.mjs";

const BASE = process.env.BASE || "http://localhost:3000";
const PAGES = ["/", "/courses", "/login"];
const SERIF = /^(times|times new roman|georgia|serif|ui-serif|system-ui)?$|times/i;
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
      out.push({
        tag: el.tagName.toLowerCase(),
        text: text.slice(0, 30),
        family: cs.fontFamily,
      });
    }
    const loaded = [...document.fonts]
      .filter((f) => f.status === "loaded")
      .map((f) => f.family.replace(/["']/g, ""));
    return { out, loaded };
  })();

await withPage(async (page) => {
  for (const path of PAGES) {
    await page.goto(BASE + path, { waitUntil: "networkidle2", timeout: 60000 });
    await page.evaluate(() => document.fonts.ready);
    const { out, loaded } = await page.evaluate(sample);
    const firstFamily = (f) => (f.split(",")[0] || "").replace(/["']/g, "").trim();
    const serif = out.filter((o) => SERIF.test(firstFamily(o.family)) || firstFamily(o.family) === "");
    check(
      `${path}: no text renders in a serif default`,
      out.length > 0 && serif.length === 0,
      `${serif.length}/${out.length} serif${serif.length ? " — first: " + serif[0].family : ""}`,
    );
    const arabic = loaded.filter((f) => /cairo|graphik|baloo/i.test(f));
    check(`${path}: the Arabic faces are loaded`, arabic.length > 0, arabic.slice(0, 3).join(", "));
    if (path === "/") {
      const ui = out.filter((o) => /cairo|graphik/i.test(o.family)).length;
      // Informational: mono/technical nodes (numbers, the wordmark) keep their
      // own stack on purpose. The pass condition is the serif count above.
      console.log(`info home: ${ui}/${out.length} sampled nodes render in Cairo`);
    }
  }
}, { width: 1280, height: 900 });

console.log(fail === 0 ? "typography verification passed" : `typography verification failed (${fail})`);
process.exit(fail === 0 ? 0 : 1);
