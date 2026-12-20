import puppeteer from "puppeteer-core";
const BASE = process.env.U;
const r = await fetch(BASE + "/api/v1/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: process.env.AEMAIL, password: process.env.APASS }) });
const cookie = (r.headers.getSetCookie?.() || []).find((x) => x.startsWith("dros_session="))?.split(";")[0];
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu", "--lang=ar-EG"] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
await p.evaluateOnNewDocument(() => { try { window.localStorage.setItem("dros.pwa.install.dismissed", "1"); } catch {} });
await b.setCookie({ name: "dros_session", value: cookie.split("=")[1], domain: "mr-mohamed-saeed-academy.vercel.app", path: "/" });
let errs = [];
p.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 120)); });
p.on("pageerror", (e) => errs.push("PAGEERROR " + String(e.message).slice(0, 100)));
const screens = [["admin", "/admin"], ["dashboard", "/dashboard"], ["wallet", "/dashboard/wallet"], ["exams", "/dashboard/exams"]];
for (const [name, route] of screens) {
  errs = [];
  const resp = await p.goto(BASE + route, { waitUntil: "networkidle2", timeout: 45000 }).catch(() => null);
  await new Promise((x) => setTimeout(x, 1200));
  const info = await p.evaluate(() => ({
    url: location.pathname,
    controls: document.querySelectorAll("main button, main a[href], main input").length,
    crashed: document.body.innerText.includes("حدث خطأ"),
    textLen: document.body.innerText.length,
    overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
  }));
  await p.screenshot({ path: `/downloads/live-${name}.png` });
  console.log(name.padEnd(10), resp?.status(), "|", info.url, "| controls", info.controls, "| crash", info.crashed, "| overflow", info.overflow, "| errs", errs.length, errs[0]?.slice(0, 60) ?? "");
}
await b.close();
