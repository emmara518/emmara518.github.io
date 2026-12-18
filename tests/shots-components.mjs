import puppeteer from "puppeteer-core";
const BASE = "http://localhost:3000";
const tag = process.env.TAG || "before";
const login = async (email, password) => {
  const r = await fetch(BASE + "/api/v1/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
  return (r.headers.getSetCookie?.() || []).find((x) => x.startsWith("dros_session="))?.split(";")[0];
};
const student = await login("student@dros-math.com", process.env.DEMO_USER_PASSWORD);
const admin = await login(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD);
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
await p.evaluateOnNewDocument(() => { try { window.localStorage.setItem("dros.pwa.install.dismissed", "1"); } catch {} });
const shots = [
  ["primary-buttons", student, "/dashboard"],
  ["course-card", student, "/dashboard/courses"],
  ["stat-cards", admin, "/admin"],
  ["empty-state", student, "/dashboard/invoices"],
  ["secondary-buttons", student, "/dashboard/settings"],
];
for (const [name, cookie, route] of shots) {
  if (cookie) await b.setCookie({ name: "dros_session", value: cookie.split("=")[1], domain: "localhost", path: "/" });
  await p.goto(BASE + route, { waitUntil: "networkidle2" });
  await new Promise((r) => setTimeout(r, 900));
  await p.screenshot({ path: `/downloads/ui-${tag}-${name}.png` });
  console.log("shot", `/downloads/ui-${tag}-${name}.png`);
}
await b.close();
