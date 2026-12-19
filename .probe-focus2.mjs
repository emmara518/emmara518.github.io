import puppeteer from "puppeteer-core";
const BASE = "http://127.0.0.1:3249";
async function main() {
  const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--disable-dev-shm-usage", "--incognito"] });
  const page = await browser.newPage();
  await page.setCacheEnabled(false);
  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('input[autocomplete="username"]');
  await page.type('input[autocomplete="username"]', "01012345678");
  await page.type('input[type="password"]', "DemoDros!2026");
  await Promise.all([page.waitForNavigation({ waitUntil: "domcontentloaded" }).catch(() => {}), page.click('button[type="submit"]')]);
  await new Promise((r) => setTimeout(r, 1800));
  await page.goto(`${BASE}/dashboard/phone`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#link-phone");
  await new Promise((r) => setTimeout(r, 600));
  await page.focus("#link-phone");
  await new Promise((r) => setTimeout(r, 400));
  const m = await page.evaluate(() => {
    const i = document.getElementById("link-phone");
    const c = getComputedStyle(i);
    return { outlineColor: c.outlineColor, outlineWidth: c.outlineWidth, borderColor: c.borderColor, focused: i.matches(":focus") };
  });
  console.log("focusState", JSON.stringify(m));
  await page.screenshot({ path: "/downloads/phone-focus-violet-v2-1440.png", fullPage: true });
  await browser.close();
}
main().catch((e) => { console.error("PROBE_FAIL", e.message); process.exit(1); });
