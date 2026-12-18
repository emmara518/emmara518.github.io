/**
 * G12 — every self-moving banner has a visible control that stops it (WCAG 2.2.2),
 * and the control is usable on a phone.
 *
 * The two home-page marquees scrolled forever; the only pause was :hover, which
 * a touch or keyboard user never triggers.
 */
import { withPage } from "./lib/browser.mjs";

const BASE = process.env.BASE || "http://localhost:3000";
let fail = 0;
const check = (name, ok, detail) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? " — " + detail : ""}`);
  if (!ok) fail++;
};

const state = () => {
  // The track class has been renamed twice on the way to the reference layout
  // (`marquee-track` → `sr-marquee-track`, plus the pipeline ticker). Match any
  // of them so a rename never turns a live pause control into a red gate.
  const tracks = [...document.querySelectorAll(".sr-marquee-track, .marquee-track, .pipeline-marquee-track")];
  const buttons = [...document.querySelectorAll('button[aria-label*="حركة الشريط"]')];
  return {
    tracks: tracks.map((t) => getComputedStyle(t).animationPlayState),
    buttons: buttons.map((b) => {
      const r = b.getBoundingClientRect();
      return { label: b.getAttribute("aria-label"), pressed: b.getAttribute("aria-pressed"), w: r.width, h: r.height };
    }),
  };
};

await withPage(async (page) => {
  await page.goto(BASE + "/", { waitUntil: "networkidle2", timeout: 60000 });
  await page.evaluate(() => document.fonts.ready);
  const before = await page.evaluate(state);
  check("the home page has self-moving tracks", before.tracks.length >= 1, `${before.tracks.length} tracks`);
  check("every track has a pause control", before.buttons.length >= 1, `${before.buttons.length} controls`);
  check("the tracks are running before the click", before.tracks.every((s) => s === "running"), before.tracks.join(","));
  check(
    "the control is a real button with an accessible name",
    before.buttons.every((b) => b.pressed !== null && /حركة الشريط/.test(b.label || "")),
    before.buttons[0]?.label,
  );

  await page.evaluate(() => {
    const btn = document.querySelector('button[aria-label*="حركة الشريط"]');
    btn.click();
  });
  const after = await page.evaluate(state);
  check("clicking pauses every track", after.tracks.every((s) => s === "paused"), after.tracks.join(","));
  check("the control reports itself pressed", after.buttons.every((b) => b.pressed === "true"));

  await page.evaluate(() => {
    const btn = document.querySelector('button[aria-label*="حركة الشريط"]');
    btn.click();
  });
  const resumed = await page.evaluate(state);
  check("clicking again resumes", resumed.tracks.every((s) => s === "running"), resumed.tracks.join(","));

  // phone: the control has to be reachable and tappable
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
  await page.reload({ waitUntil: "networkidle2" });
  const phone = await page.evaluate(state);
  check("the control exists at 390px", phone.buttons.length >= 1, `${phone.buttons.length}`);
  check(
    "the control is at least 44x44 on a phone",
    phone.buttons.every((b) => b.w >= 44 && b.h >= 44),
    phone.buttons.map((b) => `${Math.round(b.w)}x${Math.round(b.h)}`).join(","),
  );
}, { width: 1280, height: 900 });

console.log(fail === 0 ? "motion verification passed" : `motion verification failed (${fail})`);
process.exit(fail === 0 ? 0 : 1);
