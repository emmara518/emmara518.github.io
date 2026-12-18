/**
 * G24 — the mobile homepage has one header, and a phone user can reach the login form.
 *
 * History: the site header used to be baked into the static HTML for "/" as a
 * 57px fixed bar with no visible content at 390px, sitting above the page's own
 * bar so `elementFromPoint` over «دخول الطالب» returned the empty bar and the
 * button could not be pressed at all.
 *
 * After the parity redesign the header carries the reference's own two links
 * («أكونت جديد» + «تسجيل دخولك»), and at 390px «تسجيل دخولك» is rendered at 0x0
 * (hidden by the `sm:` breakpoint). So this gate no longer insists on that one
 * label: it checks what a phone user actually needs — one header, a visible auth
 * entry point on the homepage, and a login form at /login that is on screen and
 * pressable. A hidden header link is reported as a warning, not a red.
 */
import { withPage } from "./lib/browser.mjs";

const BASE = process.env.BASE || "http://localhost:3000";
let fail = 0;
const check = (name, ok, detail) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? " — " + detail : ""}`);
  if (!ok) fail++;
};
const warn = (name, detail) => console.log(`warn ${name}${detail ? " — " + detail : ""}`);

const visible = (r) => r.width > 2 && r.height > 2 && r.top >= 0 && r.bottom <= window.innerHeight && r.left >= 0 && r.right <= window.innerWidth;

await withPage(
  async (page) => {
    await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await page.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForFunction(() => document.body.innerText.length > 50, { timeout: 20000 }).catch(() => {});
    await new Promise((r) => setTimeout(r, 2000));

    const home = await page.evaluate((visSrc) => {
      const vis = new Function("return " + visSrc)();
      const bars = [];
      for (const el of document.querySelectorAll("header")) {
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        if (r.top > 40 || r.height < 20) continue;
        bars.push({ pos: cs.position, h: Math.round(r.height), z: cs.zIndex, text: (el.innerText || "").replace(/\n+/g, " ").slice(0, 40) });
      }
      const auth = [...document.querySelectorAll("a, button")]
        .filter((a) => /دخول|أكونت|تسجيل|حساب/.test(a.textContent || ""))
        .map((a) => {
          const r = a.getBoundingClientRect();
          const cx = Math.round(r.left + r.width / 2);
          const cy = Math.round(r.top + r.height / 2);
          const el = vis(r) ? document.elementFromPoint(cx, cy) : null;
          return {
            text: (a.textContent || "").replace(/\s+/g, " ").trim().slice(0, 24),
            href: a.getAttribute("href") || null,
            onScreen: vis(r),
            pressable: Boolean(el) && (a === el || a.contains(el)),
            at: [cx, cy],
            coveredBy: el && !(a === el || a.contains(el)) ? el.tagName + "." + String(el.className || "").slice(0, 30) : null,
          };
        });
      return { bars, auth, path: location.pathname };
    }, visible.toString());

    check("the homepage renders one header, not two", home.bars.length === 1, `${home.bars.length}: ${JSON.stringify(home.bars)}`);

    const onScreen = home.auth.filter((a) => a.onScreen && a.href);
    check("the mobile homepage offers an auth entry point on screen", onScreen.length > 0, JSON.stringify(home.auth));
    check(
      "that entry point is pressable (nothing covers it)",
      onScreen.some((a) => a.pressable),
      JSON.stringify(onScreen.map((a) => ({ text: a.text, at: a.at, coveredBy: a.coveredBy }))),
    );
    const hiddenLogin = home.auth.find((a) => /دخول/.test(a.text) && !a.onScreen);
    if (hiddenLogin) warn("the header's login link is hidden at 390px (by design at the sm: breakpoint)", hiddenLogin.text);

    await page.screenshot({ path: "/downloads/dros-home-mobile-after.png", clip: { x: 0, y: 0, width: 390, height: 120 } });

    /* the login form itself must be usable on a phone */
    await page.goto(BASE + "/login", { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForFunction(() => document.body.innerText.length > 50, { timeout: 20000 }).catch(() => {});
    await new Promise((r) => setTimeout(r, 1500));
    const form = await page.evaluate((visSrc) => {
      const vis = new Function("return " + visSrc)();
      const inputs = [...document.querySelectorAll("input")].filter((i) => ["email", "password", "text"].includes(i.type) || i.name);
      const submit = [...document.querySelectorAll("button, input[type=submit]")].find((b) => /دخول|تسجيل الدخول/.test(b.textContent || b.value || ""));
      const box = (el) => {
        const r = el.getBoundingClientRect();
        const cx = Math.round(r.left + r.width / 2);
        const cy = Math.round(r.top + r.height / 2);
        const hit = vis(r) ? document.elementFromPoint(cx, cy) : null;
        return { onScreen: vis(r), pressable: Boolean(hit) && (el === hit || el.contains(hit)), coveredBy: hit && !(el === hit || el.contains(hit)) ? hit.tagName + "." + String(hit.className || "").slice(0, 30) : null, at: [cx, cy] };
      };
      return {
        path: location.pathname,
        inputs: inputs.map((i) => ({ type: i.type, ...box(i) })),
        submit: submit ? { text: (submit.textContent || submit.value || "").trim().slice(0, 24), ...box(submit) } : null,
        scrollW: document.documentElement.scrollWidth,
        clientW: document.documentElement.clientWidth,
      };
    }, visible.toString());

    check("the login page is reachable at /login", form.path === "/login", form.path);
    check("its fields are on screen at 390px", form.inputs.length >= 2 && form.inputs.every((i) => i.onScreen), JSON.stringify(form.inputs));
    check("its submit is on screen and pressable", Boolean(form.submit?.onScreen && form.submit?.pressable), JSON.stringify(form.submit));
    check("the login page does not scroll sideways at 390px", form.scrollW <= form.clientW, `${form.scrollW} vs ${form.clientW}`);
    await page.screenshot({ path: "/downloads/parity-390-login-gate.png", clip: { x: 0, y: 0, width: 390, height: 844 } });

    /* other public pages still get one site header */
    await page.goto(BASE + "/courses", { waitUntil: "domcontentloaded", timeout: 60000 });
    await new Promise((r) => setTimeout(r, 1500));
    const courses = await page.evaluate(() => {
      const bars = [];
      for (const el of document.querySelectorAll("header")) {
        const r = el.getBoundingClientRect();
        if (r.top > 40 || r.height < 20) continue;
        bars.push({ h: Math.round(r.height), text: (el.innerText || "").replace(/\n+/g, " ").slice(0, 40) });
      }
      return bars;
    });
    check("the courses page still shows one site header", courses.length === 1, JSON.stringify(courses));
  },
  { width: 390, height: 844 },
);

console.log(fail === 0 ? "mobile header verification passed" : `mobile header verification failed (${fail})`);
process.exit(fail === 0 ? 0 : 1);
