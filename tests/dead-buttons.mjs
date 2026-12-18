/**
 * Dead-control test: re-list the controls before every click (the admin/user UIs
 * re-render, so a static index list goes stale), click the first control not yet
 * tried on this screen, and check that something observable happened: URL change,
 * DOM/state change, or a network request.
 *   FROM_SCREEN/TO_SCREEN screen indexes, BUDGET_MS per call, resumable via JSON.
 */
import fs from "node:fs";
import puppeteer from "puppeteer-core";
const BASE = process.env.BASE || "http://localhost:3000";
const OUT = "/tmp/plat/audit/dead-buttons.json";
const FROM_SCREEN = Number(process.env.FROM_SCREEN || 0);
const TO_SCREEN = Number(process.env.TO_SCREEN || 99);
const WAIT = Number(process.env.WAIT || 300);
const BUDGET = Number(process.env.BUDGET_MS || 82000);
const t0 = Date.now();

const login = async (email, password) => {
  const r = await fetch(BASE + "/api/v1/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
  const c = (r.headers.getSetCookie?.() || []).find((x) => x.startsWith("dros_session="));
  return c ? c.split(";")[0] : null;
};
const admin = await login(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD);
const student = await login("student@dros-math.com", process.env.DEMO_USER_PASSWORD);
const parent = await login("parent@dros-math.com", process.env.DEMO_USER_PASSWORD);
const screens = [
  [null, "زائر", "/"], [null, "زائر", "/courses"], [null, "زائر", "/courses/algebra-1sec-term1"],
  [null, "زائر", "/login"], [null, "زائر", "/register"], [null, "زائر", "/register-parent"],
  [student, "طالب", "/dashboard"], [student, "طالب", "/dashboard/courses"], [student, "طالب", "/dashboard/courses/algebra-1sec-term1"],
  [student, "طالب", "/dashboard/exams"], [student, "طالب", "/dashboard/progress"], [student, "طالب", "/dashboard/activity"],
  [student, "طالب", "/dashboard/community"], [student, "طالب", "/dashboard/wallet"], [student, "طالب", "/dashboard/invoices"],
  [student, "طالب", "/dashboard/account"], [student, "طالب", "/dashboard/settings"], [student, "طالب", "/notifications"],
  [parent, "ولي أمر", "/parent"], [admin, "أدمن", "/admin"],
];

const SEL = "main button, main a[href], header a[href], header button, nav a[href], nav button";
const LIST = (sel) => {
  const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 1 && r.height > 1 && cs.visibility !== "hidden" && cs.display !== "none" && !el.disabled; };
  const seen = new Map();
  return [...document.querySelectorAll(sel)].filter(vis).map((el) => {
    const t = ((el.textContent || "").trim() || el.getAttribute("aria-label") || el.getAttribute("title") || "(icon)").slice(0, 50);
    const n = (seen.get(t) || 0) + 1; seen.set(t, n);
    return { text: t, key: t + "#" + n, href: el.getAttribute("href") || "", tag: el.tagName };
  });
};
const CLICK = (sel, key) => {
  const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 1 && r.height > 1 && cs.visibility !== "hidden" && cs.display !== "none" && !el.disabled; };
  const seen = new Map();
  for (const el of [...document.querySelectorAll(sel)].filter(vis)) {
    const t = ((el.textContent || "").trim() || el.getAttribute("aria-label") || el.getAttribute("title") || "(icon)").slice(0, 50);
    const n = (seen.get(t) || 0) + 1; seen.set(t, n);
    if (t + "#" + n === key) { el.scrollIntoView({ block: "center" }); el.click(); return true; }
  }
  return false;
};
const SIG = () => document.body.innerText.length + "|" + document.body.innerText.slice(0, 200) + "|" +
  [...document.querySelectorAll("input")].map((i) => i.type + ":" + (i.value || "").length + ":" + i.getAttribute("aria-invalid")).join(",") + "|" +
  document.querySelectorAll("[role=dialog],[role=alert],[aria-live]").length + "|" + document.documentElement.className + "|" + [...document.querySelectorAll("[aria-expanded],[aria-pressed],[aria-selected],[data-state]")].map((e) => e.getAttribute("aria-expanded") + "" + e.getAttribute("aria-pressed") + "" + e.getAttribute("aria-selected") + "" + e.getAttribute("data-state")).join(",") + "|" + document.querySelectorAll("section, [role=tabpanel]").length;

const results = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : { controls: [] };
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu", "--lang=ar-EG"] });
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
await page.evaluateOnNewDocument(() => { try { window.localStorage.setItem("dros.pwa.install.dismissed", "1"); } catch {} });
let reqs = 0;
page.on("request", () => { reqs += 1; });
page.on("dialog", async (d) => { try { await d.dismiss(); } catch {} });

const load = async (cookie, route, fast) => {
  if (cookie) await browser.setCookie({ name: "dros_session", value: cookie.split("=")[1], domain: "localhost", path: "/" });
  else await browser.deleteCookie({ name: "dros_session", domain: "localhost", path: "/" }).catch(() => {});
  await page.goto(BASE + route, { waitUntil: fast ? "domcontentloaded" : "networkidle2", timeout: 45000 }).catch(() => {});
  await new Promise((r) => setTimeout(r, fast ? 200 : 600));
};

let budgetHit = false;
for (let s = 0; s < screens.length; s++) {
  if (s < FROM_SCREEN || s > TO_SCREEN) continue;
  const [cookie, role, route] = screens[s];
  const done = new Set(results.controls.filter((c) => c.route === route && c.role === role).map((c) => c.key));
  await load(cookie, route, false);
  let guard = 0;
  while (guard++ < 400) {
    const list = await page.evaluate(LIST, SEL);
    const next = list.find((c) => !done.has(c.key));
    if (!next) break;
    const sig0 = await page.evaluate(SIG).catch(() => "gone0"); const url0 = page.url(); const r0 = reqs;
    const clicked = await page.evaluate(CLICK, SEL, next.key);
    await new Promise((r) => setTimeout(r, WAIT));
    const sig1 = await page.evaluate(SIG).catch(() => "gone1"); const url1 = page.url();
    const responded = clicked && ((url1 !== url0) || (sig1 !== sig0) || reqs > r0) && !String(sig1).startsWith("gone");
    results.controls.push({ key: next.key, role, route, text: next.text, href: next.href, clicked, responded, urlChanged: url1 !== url0, domChanged: sig1 !== sig0, net: reqs > r0 });
    done.add(next.key);
    if (url1 !== url0 || sig1 !== sig0) await load(cookie, route, true);
    if (Date.now() - t0 > BUDGET) { budgetHit = true; break; }
  }
  fs.writeFileSync(OUT, JSON.stringify(results, null, 1));
  console.log("screen", s, route, "| controls so far:", results.controls.length);
  if (budgetHit) { console.log("BUDGET_HIT"); break; }
}
fs.writeFileSync(OUT, JSON.stringify(results, null, 1));
const dead = results.controls.filter((c) => !c.responded);
console.log(JSON.stringify({ tested: results.controls.length, dead: dead.length, deadList: dead.map((d) => `${d.role} ${d.route} :: ${d.text}${d.clicked ? "" : " (not found)"}`) }, null, 1));
await browser.close();
