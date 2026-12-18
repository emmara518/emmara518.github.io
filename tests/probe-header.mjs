import puppeteer from "puppeteer-core";
const BASE = "http://localhost:3000";
const r = await fetch(BASE + "/api/v1/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: "student@dros-math.com", password: process.env.DEMO_USER_PASSWORD }) });
const cookie = (r.headers.getSetCookie?.() || []).find((x) => x.startsWith("dros_session="))?.split(";")[0];
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
await b.setCookie({ name: "dros_session", value: cookie.split("=")[1], domain: "localhost", path: "/" });
await p.goto(BASE + "/dashboard", { waitUntil: "networkidle2" });
await new Promise((x) => setTimeout(x, 700));
const btns = await p.evaluate(() => [...document.querySelectorAll("header button, header a")].map((e) => ({
  tag: e.tagName, label: e.getAttribute("aria-label") || (e.textContent || "").trim().slice(0, 20), href: e.getAttribute("href") || "",
  svg: e.querySelector("svg")?.getAttribute("class") || "", x: Math.round(e.getBoundingClientRect().x),
})));
console.log(JSON.stringify(btns, null, 1));
await b.close();
