import puppeteer from "puppeteer-core";
const BASE = "http://localhost:3000";
const tag = process.env.TAG || "before";
const r = await fetch(BASE + "/api/v1/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD }) });
const cookie = (r.headers.getSetCookie?.() || []).find((x) => x.startsWith("dros_session="))?.split(";")[0];
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu", "--lang=ar-EG"] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
await p.evaluateOnNewDocument(() => { try { window.localStorage.setItem("dros.pwa.install.dismissed", "1"); } catch {} });
await b.setCookie({ name: "dros_session", value: cookie.split("=")[1], domain: "localhost", path: "/" });
await p.goto(BASE + "/admin", { waitUntil: "networkidle2" });
await new Promise((x) => setTimeout(x, 900));
await p.screenshot({ path: `/downloads/ui-${tag}-admin-top.png` });
// open the drawer
const opened = await p.evaluate(() => {
  const btn = [...document.querySelectorAll("header button")].find((x) => (x.getAttribute("aria-label") || "").includes("قائمة"));
  if (btn) { btn.click(); return true; } return false;
});
await new Promise((x) => setTimeout(x, 800));
await p.screenshot({ path: `/downloads/ui-${tag}-admin-drawer.png` });
console.log("shots saved", { opened });
await b.close();
