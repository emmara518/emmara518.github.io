import puppeteer from "puppeteer-core";
const BASE = process.env.BASE || "http://localhost:3000";
const login = async (email, password) => {
  const r = await fetch(BASE + "/api/v1/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
  const c = (r.headers.getSetCookie?.() || []).find((x) => x.startsWith("dros_session="));
  return c ? c.split(";")[0] : null;
};
const admin = await login(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD);
const student = await login("student@dros-math.com", process.env.DEMO_USER_PASSWORD);
const parent = await login("parent@dros-math.com", process.env.DEMO_USER_PASSWORD);
console.log("cookies:", { admin: !!admin, student: !!student, parent: !!parent });
const screens = [
  [null, "/"], [null, "/courses"], [null, "/courses/algebra-1sec-term1"], [null, "/login"], [null, "/register"], [null, "/register-parent"], [null, "/welcome"],
  [student, "/dashboard"], [student, "/dashboard/courses"], [student, "/dashboard/courses/algebra-1sec-term1"], [student, "/dashboard/exams"],
  [student, "/dashboard/progress"], [student, "/dashboard/activity"], [student, "/dashboard/community"], [student, "/dashboard/wallet"],
  [student, "/dashboard/invoices"], [student, "/dashboard/account"], [student, "/dashboard/settings"], [student, "/notifications"],
  [parent, "/parent"], [admin, "/admin"],
];
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
let total = 0;
for (const [cookie, route] of screens) {
  if (cookie) await b.setCookie({ name: "dros_session", value: cookie.split("=")[1], domain: "localhost", path: "/" });
  else await b.deleteCookie({ name: "dros_session", domain: "localhost", path: "/" }).catch(() => {});
  await p.goto(BASE + route, { waitUntil: "networkidle2", timeout: 45000 }).catch((e) => console.log("goto fail", route, e.message.slice(0, 40)));
  await new Promise((r) => setTimeout(r, 700));
  const n = await p.evaluate(() => {
    const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 1 && r.height > 1 && cs.visibility !== "hidden" && cs.display !== "none" && !el.disabled; };
    return [...document.querySelectorAll("main button, main a[href], header a[href], header button, nav a[href], nav button")].filter(vis).length;
  });
  total += n;
  console.log(String(n).padStart(3), route, "| final url:", p.url().replace(BASE, ""));
}
console.log("TOTAL", total);
await b.close();
