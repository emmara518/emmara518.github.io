import puppeteer from "puppeteer-core";
const BASE = "http://localhost:3000";
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
const cases = ["https://evil.example.com", "//evil.example.com", "/javascript:alert(1)", "/dashboard/courses"];
for (const next of cases) {
  await p.goto(`${BASE}/login?next=${encodeURIComponent(next)}`, { waitUntil: "networkidle2" });
  await p.type('input[type="email"]', "student@dros-math.com").catch(() => {});
  await p.type('input[type="password"]', process.env.DEMO_USER_PASSWORD).catch(() => {});
  await Promise.all([
    p.waitForNavigation({ waitUntil: "networkidle2", timeout: 15000 }).catch(() => {}),
    p.click('button[type="submit"]').catch(() => {}),
  ]);
  await new Promise((r) => setTimeout(r, 1200));
  const url = p.url().replace(BASE, "");
  console.log(`next=${JSON.stringify(next)} -> landed ${url} | external: ${!/^\/[^/]/.test(url) || url.startsWith("//")}`);
  await p.deleteCookie({ name: "dros_session", domain: "localhost", path: "/" }).catch(() => {});
}
await b.close();
