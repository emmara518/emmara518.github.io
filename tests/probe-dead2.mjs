import puppeteer from "puppeteer-core";
const BASE = "http://localhost:3000";
const login = async (email, password) => {
  const r = await fetch(BASE + "/api/v1/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
  return (r.headers.getSetCookie?.() || []).find((x) => x.startsWith("dros_session="))?.split(";")[0];
};
const admin = await login(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD);
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 900 });
await b.setCookie({ name: "dros_session", value: admin.split("=")[1], domain: "localhost", path: "/" });
let reqs = [];
p.on("request", (r) => reqs.push(r.method() + " " + r.url().replace(BASE, "")));
await p.goto(BASE + "/admin", { waitUntil: "networkidle2" });
await new Promise((r) => setTimeout(r, 1200));

// 1) sidebar categories: does clicking change the number of visible nav items?
const cats = await p.evaluate(() => [...document.querySelectorAll("aside button, nav button")].filter((e) => e.getAttribute("aria-expanded") !== null).map((e) => (e.textContent || "").trim()).filter(Boolean).slice(0, 8));
console.log("categories with aria-expanded:", cats.length);
for (const label of cats.slice(0, 6)) {
  const r = await p.evaluate(async (want) => {
    const sleep = (ms) => new Promise((x) => setTimeout(x, ms));
    const nav = document.querySelector("aside nav") || document.querySelector("nav");
    const el = [...nav.querySelectorAll("button")].find((e) => (e.textContent || "").trim().startsWith(want));
    if (!el) return { found: false };
    const before = { items: nav.querySelectorAll("button").length, expanded: el.getAttribute("aria-expanded") };
    el.click(); await sleep(500);
    const after = { items: nav.querySelectorAll("button").length, expanded: el.getAttribute("aria-expanded") };
    el.click(); await sleep(400);
    const restored = { items: nav.querySelectorAll("button").length, expanded: el.getAttribute("aria-expanded") };
    return { found: true, before, after, restored };
  }, label);
  console.log("  ", label, JSON.stringify(r));
}

// 2) a tab-local button: export courses
const goto = async (label) => {
  await p.evaluate(async (want) => {
    const sleep = (ms) => new Promise((x) => setTimeout(x, ms));
    const nav = document.querySelector("aside nav") || document.querySelector("nav");
    for (const c of [...nav.querySelectorAll("button")]) { if (c.getAttribute("aria-expanded") === "false") { c.click(); await sleep(60); } }
    const btn = [...nav.querySelectorAll("button")].find((b) => (b.textContent || "").trim().replace(/[\d\s()]/g, "") === want.replace(/[\d\s()]/g, ""));
    if (btn) { btn.click(); await sleep(900); }
  }, label);
  await new Promise((r) => setTimeout(r, 700));
};
await goto("جدول الكورسات");
reqs = [];
const exp = await p.evaluate(() => {
  const el = [...document.querySelectorAll("main button")].find((e) => (e.textContent || "").trim().includes("تصدير"));
  if (!el) return { found: false, buttons: [...document.querySelectorAll("main button")].map((b) => (b.textContent || "").trim()).slice(0, 12) };
  el.click(); return { found: true, label: (el.textContent || "").trim() };
});
await new Promise((r) => setTimeout(r, 1200));
console.log("\nexport button:", JSON.stringify(exp), "| requests after click:", reqs.slice(0, 4).join(" ; ") || "none");

// 3) save course with an empty form: does the user get feedback?
await goto("إضافة مقرر جديد");
const save = await p.evaluate(async () => {
  const sleep = (ms) => new Promise((x) => setTimeout(x, ms));
  const btn = [...document.querySelectorAll("main button")].find((b) => (b.textContent || "").trim().includes("حفظ"));
  if (!btn) return { found: false, buttons: [...document.querySelectorAll("main button")].map((b) => (b.textContent || "").trim()).slice(0, 12) };
  const before = { invalid: document.querySelectorAll("[aria-invalid=true]").length, text: document.body.innerText.length };
  btn.click(); await sleep(1200);
  const after = { invalid: document.querySelectorAll("[aria-invalid=true]").length, text: document.body.innerText.length, errors: [...document.querySelectorAll("[role=alert], .text-danger, [class*=danger]")].map((e) => (e.textContent || "").trim().slice(0, 40)).slice(0, 4) };
  return { found: true, label: (btn.textContent || "").trim(), before, after };
});
console.log("\nsave course (empty form):", JSON.stringify(save));
await b.close();
