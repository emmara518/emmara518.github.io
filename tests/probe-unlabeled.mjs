import puppeteer from "puppeteer-core";
const BASE = process.env.BASE || "http://localhost:3000";
const tabs = ["جدول الكورسات","جدول الامتحانات","مجموعات الامتحانات","بنك الأسئلة","جدول المستخدمين"];
const res = await fetch(BASE + "/api/v1/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD }) });
const cookie = (res.headers.getSetCookie?.() || []).find((c) => c.startsWith("dros_session="))?.split(";")[0];
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"] });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 });
await browser.setCookie({ name: "dros_session", value: cookie.split("=")[1], domain: "localhost", path: "/" });
await page.goto(BASE + "/admin", { waitUntil: "networkidle2", timeout: 45000 });
await new Promise((r) => setTimeout(r, 800));
const norm = (s) => s.replace(/[\d\s()\[\]٠-٩·.،-]/g, "");
for (const t of tabs) {
  const ok = await page.evaluate(async (text) => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const nav = document.querySelector("aside nav") || document.querySelector("nav");
    if (!nav) return false;
    const norm = (s) => s.replace(/[\d\s()\[\]٠-٩·.،-]/g, "");
    const btn = [...nav.querySelectorAll("button")].find((b) => norm((b.textContent || "").trim()) === norm(text));
    if (!btn) return false; btn.click(); await sleep(900); return true;
  }, t);
  if (!ok) { console.log(t, "NAVFAIL"); continue; }
  await new Promise((r) => setTimeout(r, 700));
  const found = await page.evaluate(() => {
    const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none"; };
    const out = [];
    for (const el of document.querySelectorAll("main select, main input, main textarea")) {
      if (!vis(el) || el.getAttribute("type") === "hidden") continue;
      if (el.getAttribute("aria-label") || el.getAttribute("aria-labelledby")) continue;
      if (el.id && document.querySelector(`label[for="${el.id}"]`)) continue;
      if (el.closest("label")) continue;
      out.push({ html: el.outerHTML.slice(0, 220), parent: (el.parentElement?.outerHTML || "").slice(0, 320) });
    }
    return out;
  });
  console.log("==", t);
  for (const f of found) console.log("   HTML:", f.html, "\n   PARENT:", f.parent);
}
await browser.close();
