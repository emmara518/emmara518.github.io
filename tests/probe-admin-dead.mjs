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
const targets = ["الرئيسية والتقارير", "الأكواد والشحن والمالية", "تفعيل الاشتراك وتسجيل الإيصال", "المناهج والمقررات", "تصدير الكورسات", "حفظ ونشر المقرر"];
let reqs = [], responses = [], consoleErrs = [];
p.on("request", (r) => reqs.push(r.method() + " " + r.url().replace(BASE, "")));
p.on("response", (r) => responses.push(r.status() + " " + r.url().replace(BASE, "")));
p.on("console", (m) => { if (m.type() === "error") consoleErrs.push(m.text().slice(0, 120)); });
await p.goto(BASE + "/admin", { waitUntil: "networkidle2" });
await new Promise((r) => setTimeout(r, 1200));
for (const label of targets) {
  // find and click, capturing state before/after
  reqs = []; responses = []; consoleErrs = [];
  const before = await p.evaluate(() => ({ nodes: document.querySelectorAll("*").length, expanded: [...document.querySelectorAll("[aria-expanded]")].map((e) => e.getAttribute("aria-expanded")).join(""), textLen: document.body.innerText.length }));
  const info = await p.evaluate((want) => {
    const el = [...document.querySelectorAll("button, a")].find((e) => ((e.textContent || "").trim() || e.getAttribute("aria-label") || "").startsWith(want));
    if (!el) return { found: false };
    const d = { found: true, tag: el.tagName, disabled: el.disabled, ariaExpanded: el.getAttribute("aria-expanded"), type: el.getAttribute("type"), form: !!el.closest("form") };
    el.scrollIntoView({ block: "center" }); el.click();
    return d;
  }, label);
  await new Promise((r) => setTimeout(r, 900));
  const after = await p.evaluate(() => ({ nodes: document.querySelectorAll("*").length, expanded: [...document.querySelectorAll("[aria-expanded]")].map((e) => e.getAttribute("aria-expanded")).join(""), textLen: document.body.innerText.length, url: location.pathname }));
  console.log("\n==", label, JSON.stringify(info));
  console.log("   dom:", before.nodes, "->", after.nodes, "| textLen:", before.textLen, "->", after.textLen, "| aria-expanded changed:", before.expanded !== after.expanded, "| url:", after.url);
  console.log("   requests:", reqs.slice(0, 4).join(" ; ") || "none");
  console.log("   responses:", responses.slice(0, 4).join(" ; ") || "none");
  console.log("   consoleErrors:", consoleErrs.slice(0, 2).join(" ; ") || "none");
  await p.goto(BASE + "/admin", { waitUntil: "domcontentloaded" });
  await new Promise((r) => setTimeout(r, 800));
}
await b.close();
