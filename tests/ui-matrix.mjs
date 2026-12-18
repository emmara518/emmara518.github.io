/**
 * UI matrix — every screen, every control.
 *
 * Per screen it records the interactive inventory (buttons, links, inputs, forms)
 * and checks the things a static review keeps missing:
 *   - a link that points nowhere or at a page that answers >= 400
 *   - an input with no label (screen readers, and the browser can't autofill it)
 *   - a button with no accessible name
 *   - an image with no alt
 *   - a control smaller than the WCAG 24x24 target (mobile)
 *
 * Run against a live instance: node tests/ui-matrix.mjs
 */
import puppeteer from "puppeteer-core";
import fs from "node:fs";

const BASE = process.env.BASE || "http://localhost:3000";
const OUT = process.env.OUT || "/tmp/plat/tests-ui.json";
const GROUP = process.env.GROUP || "core";

async function login(email, password) {
  const res = await fetch(BASE + "/api/v1/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  return (res.headers.getSetCookie?.() || []).find((c) => c.startsWith("dros_session="))?.split(";")[0];
}

const INVENTORY = () => {
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none";
  };
  const controls = [...document.querySelectorAll("button, a[href], input, select, textarea")].filter(visible);
  const unlabeledInputs = [...document.querySelectorAll("input, select, textarea")]
    .filter(visible)
    .filter((el) => {
      if (el.getAttribute("aria-label") || el.getAttribute("aria-labelledby")) return false;
      if (el.id && document.querySelector(`label[for="${el.id}"]`)) return false;
      if (el.closest("label")) return false;
      if (el.getAttribute("type") === "hidden") return false;
      return true;
    })
    .map((el) => ({ tag: el.tagName, type: el.getAttribute("type"), name: el.getAttribute("name"), placeholder: el.getAttribute("placeholder") }));
  const namelessButtons = [...document.querySelectorAll("button")]
    .filter(visible)
    .filter((el) => !(el.textContent || "").trim() && !el.getAttribute("aria-label") && !el.getAttribute("title"))
    .map((el) => (el.className || "").toString().slice(0, 60));
  const imagesNoAlt = [...document.querySelectorAll("img")]
    .filter(visible)
    .filter((el) => !el.hasAttribute("alt"))
    .map((el) => (el.getAttribute("src") || "").slice(0, 60));
  const smallTargets = [...document.querySelectorAll("button, a[href]")]
    .filter(visible)
    .map((el) => ({ el, r: el.getBoundingClientRect() }))
    .filter(({ r }) => r.width < 24 || r.height < 24)
    .map(({ el, r }) => ({ text: (el.textContent || "").trim().slice(0, 25), w: Math.round(r.width), h: Math.round(r.height) }));
  const links = [...document.querySelectorAll("a[href]")].filter(visible).map((a) => a.getAttribute("href"));
  const deadLinks = links.filter((h) => !h || h === "#" || h.startsWith("javascript:"));
  const forms = [...document.querySelectorAll("form")].filter(visible).length;
  return {
    counts: { buttons: controls.filter((c) => c.tagName === "BUTTON").length, links: links.length, inputs: controls.filter((c) => ["INPUT", "SELECT", "TEXTAREA"].includes(c.tagName)).length, forms },
    unlabeledInputs,
    namelessButtons,
    imagesNoAlt,
    smallTargets: smallTargets.slice(0, 12),
    smallTargetCount: smallTargets.length,
    deadLinks,
    internalLinks: [...new Set(links.filter((h) => h && h.startsWith("/")))],
  };
};

async function main() {
  const admin = await login(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD);
  const student = await login(process.env.STUDENT_EMAIL || "student@dros-math.com", process.env.DEMO_USER_PASSWORD);
  const parent = await login(process.env.PARENT_EMAIL || "parent@dros-math.com", process.env.DEMO_USER_PASSWORD);

  const exams = await fetch(BASE + "/api/v1/admin/exams", { headers: { cookie: admin } }).then((r) => r.json()).catch(() => null);
  const examIds = [...JSON.stringify(exams || {}).matchAll(/"id":"([0-9a-f-]{36})"/g)].map((m) => m[1]);
  let examId = null;
  for (const id of examIds) {
    const d = await fetch(`${BASE}/api/v1/exams/${id}`, { headers: { cookie: student } });
    if (d.status === 200) { examId = id; break; }
  }
  const kids = await fetch(BASE + "/api/v1/parent/children", { headers: { cookie: parent } }).then((r) => r.json()).catch(() => null);
  const kidId = (JSON.stringify(kids || {}).match(/"id":"([0-9a-f-]{36})"/) || [])[1];

  const screens = [
    [null, "زائر", "/"], [null, "زائر", "/courses"], [null, "زائر", "/courses/algebra-1sec-term1"],
    [null, "زائر", "/login"], [null, "زائر", "/register"], [null, "زائر", "/register-parent"], [null, "زائر", "/welcome"],
    [student, "طالب", "/dashboard"], [student, "طالب", "/dashboard/courses"], [student, "طالب", "/dashboard/courses/algebra-1sec-term1"],
    [student, "طالب", "/dashboard/exams"], ...(examId ? [[student, "طالب", `/dashboard/exams/${examId}`]] : []),
    [student, "طالب", "/dashboard/progress"], [student, "طالب", "/dashboard/activity"], [student, "طالب", "/dashboard/community"],
    [student, "طالب", "/dashboard/wallet"], [student, "طالب", "/dashboard/invoices"], [student, "طالب", "/dashboard/account"],
    [student, "طالب", "/dashboard/settings"], [student, "طالب", "/notifications"],
    [parent, "ولي أمر", "/parent"], ...(kidId ? [[parent, "ولي أمر", `/parent/children/${kidId}`], [parent, "ولي أمر", `/parent/children/${kidId}/report`]] : []),
  ];

  const browser = await puppeteer.launch({
    executablePath: "/usr/bin/google-chrome",
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu", "--lang=ar-EG"],
  });

  const results = [];
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await page.evaluateOnNewDocument(() => { try { window.localStorage.setItem("dros.pwa.install.dismissed", "1"); } catch {} });

  let currentCookie = null;
  for (const [cookie, role, route] of screens) {
    if (cookie && cookie !== currentCookie) {
      await browser.setCookie({ name: "dros_session", value: cookie.split("=")[1], domain: "localhost", path: "/" });
      currentCookie = cookie;
    }
    if (!cookie && currentCookie) {
      await browser.deleteCookie({ name: "dros_session", domain: "localhost", path: "/" });
      currentCookie = null;
    }
    const errs = [];
    page.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 120)); });
    let status = 0;
    try {
      const res = await page.goto(BASE + route, { waitUntil: "networkidle2", timeout: 40000 });
      status = res?.status() ?? 0;
      await new Promise((r) => setTimeout(r, 500));
    } catch (e) {
      errs.push("NAV: " + String(e.message).slice(0, 80));
    }
    const inv = await page.evaluate(INVENTORY);
    // resolve every internal link on the page
    const brokenLinks = [];
    for (const href of inv.internalLinks) {
      try {
        const r = await fetch(BASE + href, { headers: cookie ? { cookie } : {}, redirect: "manual" });
        if (r.status >= 400) brokenLinks.push(`${href} -> ${r.status}`);
      } catch {
        brokenLinks.push(`${href} -> ERR`);
      }
    }
    results.push({ role, route, status, errors: [...new Set(errs)], ...inv, brokenLinks });
    page.removeAllListeners("console");
    console.log(`${status === 200 && !errs.length && !brokenLinks.length ? "OK  " : "WARN"} ${role} ${route} | controls=${inv.counts.buttons + inv.counts.inputs + inv.counts.links} unlabeled=${inv.unlabeledInputs.length} nameless=${inv.namelessButtons.length} small=${inv.smallTargetCount} broken=${brokenLinks.length}`);
  }
  await browser.close();

  const totals = results.reduce(
    (a, r) => ({
      screens: a.screens + 1,
      controls: a.controls + r.counts.buttons + r.counts.inputs + r.counts.links,
      buttons: a.buttons + r.counts.buttons,
      links: a.links + r.counts.links,
      inputs: a.inputs + r.counts.inputs,
      forms: a.forms + r.counts.forms,
      unlabeled: a.unlabeled + r.unlabeledInputs.length,
      nameless: a.nameless + r.namelessButtons.length,
      small: a.small + r.smallTargetCount,
      broken: a.broken + r.brokenLinks.length,
      dead: a.dead + r.deadLinks.length,
      consoleErrors: a.consoleErrors + r.errors.length,
    }),
    { screens: 0, controls: 0, buttons: 0, links: 0, inputs: 0, forms: 0, unlabeled: 0, nameless: 0, small: 0, broken: 0, dead: 0, consoleErrors: 0 },
  );

  fs.writeFileSync(OUT, JSON.stringify({ totals, results }, null, 2));
  console.log("\nTOTALS", JSON.stringify(totals));
  console.log("full results:", OUT);
}

main().catch((e) => { console.error("UI MATRIX ERROR", e); process.exit(1); });
