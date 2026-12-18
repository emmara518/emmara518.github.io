/**
 * Live UX audit: every public link, every public control, every admin tab.
 * Read-only: navigation and rendering only, no action buttons that mutate.
 */
import puppeteer from "puppeteer-core";
const BASE = process.env.U;
const ADMIN = { email: process.env.AEMAIL, password: process.env.APASS };
const out = { links: [], pages: [], adminTabs: [], technical: [] };

const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu", "--lang=ar-EG"] });
const ctx = await b.createBrowserContext();
const p = await ctx.newPage();
await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
await p.evaluateOnNewDocument(() => { try { window.localStorage.setItem("dros.pwa.install.dismissed", "1"); } catch {} });
let consoleErrs = [];
p.on("console", (m) => { if (m.type() === "error") consoleErrs.push(m.text().slice(0, 140)); });
p.on("pageerror", (e) => consoleErrs.push("PAGEERROR " + String(e.message).slice(0, 120)));

const publicPages = ["/", "/courses", "/courses/algebra-1sec-term1", "/login", "/register", "/register-parent", "/welcome", "/nonexistent-page"];
const links = new Set();
for (const route of publicPages) {
  consoleErrs = [];
  const resp = await p.goto(BASE + route, { waitUntil: "networkidle2", timeout: 45000 }).catch(() => null);
  await new Promise((r) => setTimeout(r, 800));
  const info = await p.evaluate(() => {
    const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 1 && r.height > 1 && cs.visibility !== "hidden" && cs.display !== "none"; };
    const controls = [...document.querySelectorAll("main button, main a[href], header button, header a[href], nav button, nav a[href]")].filter(vis);
    const technical = [...document.querySelectorAll("main")].map((m) => m.innerText).join(" ")
      .match(/(undefined|null|NaN|TypeError|Error:|stack trace|\[object Object\]|500|Internal Server)/gi) || [];
    const hrefs = [...document.querySelectorAll("a[href^='/']")].map((a) => a.getAttribute("href").split("?")[0]);
    return { controls: controls.length, technical: [...new Set(technical)], hrefs, textLen: document.body.innerText.length };
  });
  info.hrefs.forEach((h) => links.add(h));
  out.pages.push({ route, status: resp ? resp.status() : 0, controls: info.controls, technical: info.technical, consoleErrs: consoleErrs.length });
  if (info.technical.length) out.technical.push({ route, found: info.technical });
  console.log(route.padEnd(34), "status", resp ? resp.status() : "ERR", "| controls", String(info.controls).padStart(3), "| technical", info.technical.length, "| console", consoleErrs.length);
}

// link status sweep
for (const href of [...links].slice(0, 60)) {
  const r = await fetch(BASE + href, { redirect: "manual" }).catch(() => ({ status: 0 }));
  out.links.push({ href, status: r.status });
}
const broken = out.links.filter((l) => l.status >= 400 || l.status === 0);
console.log(`\nlinks checked ${out.links.length} | broken ${broken.length}`, broken.slice(0, 6));

// admin console: walk every tab through the real sidebar, read-only
const login = await fetch(BASE + "/api/v1/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(ADMIN) });
const cookie = (login.headers.getSetCookie?.() || []).find((x) => x.startsWith("dros_session="))?.split(";")[0];
const host = new URL(BASE).hostname;
await ctx.setCookie?.({ name: "dros_session", value: cookie.split("=")[1], domain: host, path: "/" }).catch?.(() => {});
await b.setCookie({ name: "dros_session", value: cookie.split("=")[1], domain: host, path: "/" });
await p.goto(BASE + "/admin", { waitUntil: "networkidle2", timeout: 45000 });
await new Promise((r) => setTimeout(r, 1500));
const labels = await p.evaluate(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const nav = document.querySelector("aside nav") || document.querySelector("nav");
  if (!nav) return [];
  for (const c of [...nav.querySelectorAll("button")]) if (c.getAttribute("aria-expanded") === "false") { c.click(); await sleep(60); }
  await sleep(300);
  return [...nav.querySelectorAll("button")].map((b) => (b.textContent || "").trim()).filter((t) => t && t.length < 40);
});
let tabCrashes = 0, tabErrors = 0;
for (const label of labels) {
  consoleErrs = [];
  const clicked = await p.evaluate(async (text) => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const nav = document.querySelector("aside nav") || document.querySelector("nav");
    const norm = (s) => s.replace(/[\d\s()\[\]٠-٩·.،-]/g, "");
    const btn = [...nav.querySelectorAll("button")].find((b) => norm((b.textContent || "").trim()) === norm(text));
    if (!btn) return false;
    btn.click(); await sleep(700); return true;
  }, label);
  if (!clicked) continue;
  await new Promise((r) => setTimeout(r, 700));
  const state = await p.evaluate(() => ({
    crashed: document.body.innerText.includes("حدث خطأ في عرض هذه الصفحة") || document.body.innerText.includes("Something went wrong"),
    technical: /(undefined|NaN|TypeError|\[object Object\])/.test(document.querySelector("main")?.innerText || ""),
  }));
  if (state.crashed) tabCrashes++;
  if (state.technical) tabErrors++;
  out.adminTabs.push({ label, crashed: state.crashed, technical: state.technical, consoleErrs: consoleErrs.length });
}
console.log(`\nadmin tabs walked ${out.adminTabs.length} | crashed ${tabCrashes} | technical text ${tabErrors}`);
const fs = await import("node:fs");
fs.writeFileSync("/tmp/plat/audit/live-ux.json", JSON.stringify(out, null, 1));
await b.close();
