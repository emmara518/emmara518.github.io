import { chromium } from "playwright";
import { registerUI, POOL, loginUI } from "../tests/journeys/jrny-lib.mjs";
const BASE = "http://127.0.0.1:3040";
const b = await chromium.launch();
// parent page markers
{
  const ctx = await b.newContext({ locale: "ar-EG" });
  const p = await ctx.newPage();
  await loginUI(p, "parent@dros-math.com", "12345678");
  await p.goto(BASE + "/parent", { waitUntil: "networkidle" });
  await p.waitForTimeout(1500);
  const info = await p.evaluate(() => ({
    title: document.title,
    hasGateWord: (document.body.textContent || "").includes("بوابة") || (document.body.textContent || "").includes("أولياء الأمور"),
    headings: [...document.querySelectorAll("h1,h2")].map((e) => (e.textContent || "").trim()).slice(0, 4),
    footer: !!document.querySelector("footer"),
  }));
  console.log("PARENT:", JSON.stringify(info, null, 1));
  await ctx.close();
}
// dashboard nav + footer
{
  const ctx = await b.newContext({ locale: "ar-EG" });
  const p = await ctx.newPage();
  await loginUI(p, "student@dros-math.com", "12345678");
  await p.goto(BASE + "/dashboard", { waitUntil: "networkidle" });
  const info = await p.evaluate(() => ({
    headerNavLinks: [...document.querySelectorAll("header nav a")].map((e) => (e.textContent || "").trim()).slice(0, 8),
    allNavHomeLinks: [...document.querySelectorAll("nav a")].map((e) => (e.textContent || "").trim()).filter((t) => t.includes("الرئيسية")),
    footer: !!document.querySelector("footer"),
    createAccountLink: !!document.querySelector('a[href="/register"]'),
    loginLink: !!document.querySelector('a[href="/login"]'),
  }));
  console.log("DASHBOARD:", JSON.stringify(info, null, 1));
  await ctx.close();
}
await b.close();
await POOL.end();
