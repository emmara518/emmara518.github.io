/** Shared headless-Chrome launcher for the gates that need a rendered page. */
import puppeteer from "puppeteer-core";

export async function withPage(run, { width = 1280, height = 900 } = {}) {
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME || "/usr/bin/google-chrome",
    headless: true,
    args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--font-render-hinting=none"],
  });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width, height, deviceScaleFactor: 1 });
    return await run(page);
  } finally {
    await browser.close();
  }
}
