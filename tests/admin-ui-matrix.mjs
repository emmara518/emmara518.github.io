/**
 * Admin console UI matrix — the console keeps its tab in client state, so the URL
 * cannot address a tab. This walks the real navigation: click each category, click
 * each sub-item, then run the same control checks the other screens get.
 *
 * node tests/admin-ui-matrix.mjs
 */
import puppeteer from "puppeteer-core";
import fs from "node:fs";

const BASE = process.env.BASE || "http://localhost:3000";
const OUT = process.env.OUT || "/tmp/plat/tests-admin-ui.json";

const INVENTORY = () => {
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none";
  };
  const buttons = [...document.querySelectorAll("main button, main a[href], main input, main select, main textarea")].filter(visible);
  const unlabeled = [...document.querySelectorAll("main input, main select, main textarea")]
    .filter(visible)
    .filter((el) => {
      if (el.getAttribute("aria-label") || el.getAttribute("aria-labelledby")) return false;
      if (el.id && document.querySelector(`label[for="${el.id}"]`)) return false;
      if (el.closest("label")) return false;
      return el.getAttribute("type") !== "hidden";
    })
    .map((el) => ({ tag: el.tagName, type: el.getAttribute("type"), placeholder: el.getAttribute("placeholder") }));
  const nameless = [...document.querySelectorAll("main button")]
    .filter(visible)
    .filter((el) => !(el.textContent || "").trim() && !el.getAttribute("aria-label") && !el.getAttribute("title"))
    .length;
  const small = [...document.querySelectorAll("main button, main a[href]")]
    .filter(visible)
    .filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width < 24 || r.height < 24;
    }).length;
  const headings = [...document.querySelectorAll("main h1, main h2, main h3")].filter(visible).map((h) => h.textContent.trim().slice(0, 40));
  return {
    counts: {
      buttons: buttons.filter((b) => b.tagName === "BUTTON").length,
      links: buttons.filter((b) => b.tagName === "A").length,
      inputs: buttons.filter((b) => ["INPUT", "SELECT", "TEXTAREA"].includes(b.tagName)).length,
      forms: [...document.querySelectorAll("main form")].filter(visible).length,
    },
    unlabeled,
    nameless,
    small,
    headings: headings.slice(0, 3),
    section: (document.querySelector("main h2, main h3")?.textContent || "").trim().slice(0, 50),
    overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
  };
};

async function main() {
  const res = await fetch(BASE + "/api/v1/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD }),
  });
  const cookie = (res.headers.getSetCookie?.() || []).find((c) => c.startsWith("dros_session="))?.split(";")[0];

  const browser = await puppeteer.launch({
    executablePath: "/usr/bin/google-chrome",
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu", "--lang=ar-EG"],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await page.evaluateOnNewDocument(() => { try { window.localStorage.setItem("dros.pwa.install.dismissed", "1"); } catch {} });
  await browser.setCookie({ name: "dros_session", value: cookie.split("=")[1], domain: "localhost", path: "/" });

  const errs = [];
  page.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 140)); });
  page.on("pageerror", (e) => errs.push("PAGEERROR: " + String(e.message).slice(0, 140)));

  await page.goto(BASE + "/admin", { waitUntil: "networkidle2", timeout: 45000 });
  await new Promise((r) => setTimeout(r, 800));

  // Open the mobile drawer, expand every category, read the sub-item labels.
  const labels = await page.evaluate(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const nav = document.querySelector("aside nav") || document.querySelector("nav");
    if (!nav) return [];
    for (const c of [...nav.querySelectorAll("button")]) {
      if (c.getAttribute("aria-expanded") === "false") { c.click(); await sleep(80); }
    }
    await sleep(300);
    return [...nav.querySelectorAll("button")].map((b) => (b.textContent || "").trim()).filter(Boolean);
  });

  const items = labels.filter((t) => !t.startsWith("◆") && t.length < 40);
  const results = [];
  for (const label of items) {
    const before = errs.length;
    const clicked = await page.evaluate(async (text) => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const nav = document.querySelector("aside nav") || document.querySelector("nav");
      if (!nav) return false;
      const norm = (s) => s.replace(/\d+$/, "").trim();
      const btn = [...nav.querySelectorAll("button")].find((b) => (b.textContent || "").trim() === text || norm((b.textContent || "").trim()) === text);
      if (!btn) return false;
      btn.click();
      await sleep(150);
      return true;
    }, label);
    if (!clicked) { console.log("SKIP", label); continue; }
    await new Promise((r) => setTimeout(r, 900));
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    await new Promise((r) => setTimeout(r, 350));
    const inv = await page.evaluate(INVENTORY);
    await page.setViewport({ width: 1440, height: 900 });
    await new Promise((r) => setTimeout(r, 200));
    const crashed = await page.evaluate(() => document.body.innerText.includes("حدث خطأ في عرض هذه الصفحة"));
    results.push({ label, ...inv, crashed, errors: errs.slice(before) });
    console.log(`${crashed || inv.overflow || inv.unlabeled.length || inv.nameless ? "WARN" : "OK  "} ${label} | section="${inv.section}" b=${inv.counts.buttons} in=${inv.counts.inputs} unlabeled=${inv.unlabeled.length} nameless=${inv.nameless} small=${inv.small} overflow=${inv.overflow} ${crashed ? "CRASH" : ""}`);
    if (crashed) {
      await page.goto(BASE + "/admin", { waitUntil: "networkidle2" });
      await new Promise((r) => setTimeout(r, 700));
    }
  }

  await browser.close();
  const totals = results.reduce((a, r) => ({
    tabs: a.tabs + 1,
    buttons: a.buttons + r.counts.buttons,
    inputs: a.inputs + r.counts.inputs,
    forms: a.forms + r.counts.forms,
    unlabeled: a.unlabeled + r.unlabeled.length,
    nameless: a.nameless + r.nameless,
    small: a.small + r.small,
    crashed: a.crashed + (r.crashed ? 1 : 0),
    overflow: a.overflow + (r.overflow ? 1 : 0),
    consoleErrors: a.consoleErrors + r.errors.length,
  }), { tabs: 0, buttons: 0, inputs: 0, forms: 0, unlabeled: 0, nameless: 0, small: 0, crashed: 0, overflow: 0, consoleErrors: 0 });

  fs.writeFileSync(OUT, JSON.stringify({ totals, results }, null, 2));
  console.log("\nTOTALS", JSON.stringify(totals));
}
main().catch((e) => { console.error("ADMIN UI MATRIX ERROR", e); process.exit(1); });
