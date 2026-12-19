/**
 * G30 — the footer credit names the client, not the reference's developers.
 *
 * The reference line reads `<Developed By>Omar,Emad<All Copy Rights Reserved
 * @2026>`. Those two names are the reference site's own developers; the owner
 * decided on 2026-12-19 that the platform ships his client's name instead.
 * This gate keeps the shape and the face and only insists on the name, so a
 * merge from the reference branch cannot quietly put them back.
 */
import { withPage } from "./lib/browser.mjs";

const BASE = process.env.BASE || "http://localhost:3000";
let fail = 0;
const check = (name, ok, detail) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? " — " + detail : ""}`);
  if (!ok) fail++;
};

await withPage(async (page) => {
  await page.goto(BASE + "/login", { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForFunction(() => document.body.innerText.includes("Developed By"), { timeout: 20000 }).catch(() => {});

  const line = await page.evaluate(() => {
    const el = [...document.querySelectorAll("footer div[dir]")].pop();
    if (!el) return null;
    const face = getComputedStyle(el.querySelector("span") || el).fontFamily;
    return { text: (el.innerText || "").replace(/\s+/g, " ").trim(), dir: el.getAttribute("dir"), face };
  });

  check("the footer credit line renders", Boolean(line), line ? line.text : "no line");
  if (!line) {
    console.log(`footer credit verification failed (${fail})`);
    process.exit(1);
  }
  check("it names the client", /Mohamed Saeed Academy/.test(line.text), line.text);
  check("it does not name the reference's developers", !/\bOmar\b|\bEmad\b/.test(line.text), line.text);
  check("the shape is kept", /Developed By/.test(line.text) && /All Copy Rights Reserved @2026/.test(line.text), line.text);
  check("the line is ltr", line.dir === "ltr", String(line.dir));
  check("the face is Comfortaa", /comfortaa/i.test(line.face), line.face);
});

if (fail > 0) {
  console.log(`footer credit verification failed (${fail})`);
  process.exit(1);
}
console.log("footer credit verification passed");
