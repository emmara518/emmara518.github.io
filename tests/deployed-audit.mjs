import puppeteer from "puppeteer-core";
import fs from "node:fs";
const BASE = process.env.DEPLOY_URL;
const screens = [
  ["home", "/"], ["courses", "/courses"], ["course-detail", "/courses/algebra-1sec-term1"],
  ["login", "/login"], ["register", "/register"], ["register-parent", "/register-parent"],
  ["welcome", "/welcome"], ["not-found", "/this-page-does-not-exist"],
];
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu", "--lang=ar-EG"] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
await p.evaluateOnNewDocument(() => { try { window.localStorage.setItem("dros.pwa.install.dismissed", "1"); } catch {} });
const report = [];
const links = new Set();
let consoleErrors = [];
p.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text().slice(0, 140)); });
p.on("pageerror", (e) => consoleErrors.push("PAGEERROR " + String(e.message).slice(0, 120)));
for (const [name, route] of screens) {
  consoleErrors = [];
  const resp = await p.goto(BASE + route, { waitUntil: "networkidle2", timeout: 45000 }).catch((e) => ({ status: () => "ERR " + e.message.slice(0, 40) }));
  await new Promise((r) => setTimeout(r, 900));
  const info = await p.evaluate(() => {
    const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 1 && r.height > 1 && cs.visibility !== "hidden" && cs.display !== "none"; };
    const controls = [...document.querySelectorAll("main button, main a[href], main input, main select, main textarea, header a[href], header button")].filter(vis);
    const unlabeled = [...document.querySelectorAll("main input, main select, main textarea")].filter(vis).filter((el) => {
      if (el.getAttribute("aria-label") || el.getAttribute("aria-labelledby") || el.getAttribute("placeholder")) return false;
      if (el.id && document.querySelector(`label[for="${el.id}"]`)) return false;
      return !el.closest("label");
    }).length;
    const small = [...document.querySelectorAll("main button, main a[href]")].filter(vis).filter((el) => { const r = el.getBoundingClientRect(); return r.width < 24 || r.height < 24; }).length;
    return {
      title: document.title.slice(0, 60),
      controls: controls.length,
      forms: [...document.querySelectorAll("main form")].filter(vis).length,
      unlabeled, small,
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      textLen: document.body.innerText.length,
      hrefs: [...document.querySelectorAll("a[href^='/']")].map((a) => a.getAttribute("href")),
    };
  });
  info.hrefs.forEach((h) => links.add(h.split("?")[0]));
  await p.screenshot({ path: `/downloads/dep-${name}.png` });
  report.push({ name, route, status: typeof resp.status === "function" ? resp.status() : resp, ...info, consoleErrors: consoleErrors.slice(0, 3) });
  console.log(name.padEnd(16), "status", report.at(-1).status, "| controls", info.controls, "| forms", info.forms, "| unlabeled", info.unlabeled, "| small", info.small, "| overflow", info.overflow, "| consoleErrs", consoleErrors.length);
}
// link check (read-only GETs)
const linkResults = [];
for (const href of [...links].slice(0, 40)) {
  const r = await fetch(BASE + href, { redirect: "manual" }).catch((e) => ({ status: 0 }));
  linkResults.push({ href, status: r.status });
}
const broken = linkResults.filter((l) => l.status >= 400 || l.status === 0);
console.log("\ninternal links checked:", linkResults.length, "| broken:", broken.length, broken.slice(0, 8));
fs.writeFileSync("/tmp/plat/audit/deployed.json", JSON.stringify({ report, linkResults }, null, 1));
await b.close();
