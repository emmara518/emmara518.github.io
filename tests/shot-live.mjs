import puppeteer from "puppeteer-core";
const BASE = process.env.U;
const tag = process.env.TAG;
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
for (const [name, route] of [["home", "/"], ["courses", "/courses"]]) {
  await p.goto(BASE + route, { waitUntil: "networkidle2", timeout: 45000 });
  await new Promise((r) => setTimeout(r, 900));
  await p.screenshot({ path: `/downloads/live-${tag}-${name}.png` });
}
await b.close();
console.log("shots", tag);
