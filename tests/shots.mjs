import puppeteer from "puppeteer-core";
const BASE = "http://localhost:3000";
const tag = process.env.TAG || "before";
const login = async (email, password) => {
  const r = await fetch(BASE + "/api/v1/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
  return (r.headers.getSetCookie?.() || []).find((x) => x.startsWith("dros_session="))?.split(";")[0];
};
const student = await login("student@dros-math.com", process.env.DEMO_USER_PASSWORD);
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu", "--lang=ar-EG"] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
await p.evaluateOnNewDocument(() => { try { window.localStorage.setItem("dros.pwa.install.dismissed", "1"); } catch {} });
await b.setCookie({ name: "dros_session", value: student.split("=")[1], domain: "localhost", path: "/" });
const shots = [
  ["dashboard-top", "/dashboard", 0],
  ["dashboard-scroll", "/dashboard", 700],
  ["course-top", "/dashboard/courses/algebra-1sec-term1", 0],
  ["course-scroll", "/dashboard/courses/algebra-1sec-term1", 700],
];
for (const [name, route, scroll] of shots) {
  await p.goto(BASE + route, { waitUntil: "networkidle2" });
  await new Promise((r) => setTimeout(r, 800));
  if (scroll) { await p.evaluate((y) => window.scrollTo(0, y), scroll); await new Promise((r) => setTimeout(r, 500)); }
  await p.screenshot({ path: `/downloads/ui-${tag}-${name}.png` });
  console.log("shot", `/downloads/ui-${tag}-${name}.png`);
}
await b.close();
