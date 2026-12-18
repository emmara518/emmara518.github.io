/**
 * Shared plumbing for the parity gates (P1..P8).
 *
 * Every gate answers one axis of the same question: does our screen feel the
 * same as https://mr-mohamed-saeed.com/ to the student and to the admin?
 *
 * Expectations live in `scripts/gates/parity/spec/*.json`, measured from the
 * reference (see `scripts/gates/parity/README.md`). A gate with nothing
 * measured for a screen prints «غير مقيس» for it instead of pretending to pass:
 * exit 2 means "nothing was measurable", never "all good".
 *
 * Exit codes: 0 every measured expectation held · 1 at least one broke ·
 * 2 nothing measurable (spec missing, no demo password, no running build).
 *
 *   BASE=http://localhost:3000 DEMO_USER_PASSWORD=... node scripts/gates/parity-p1-nav.mjs
 */
import { readdirSync, readFileSync, existsSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const HERE = dirname(fileURLToPath(import.meta.url));
export const SPEC_DIR = process.env.PARITY_SPEC_DIR || resolve(HERE, "..", "parity", "spec");
export const BASE = (process.env.BASE || "http://localhost:3000").replace(/\/+$/, "");

/* ── spec ──────────────────────────────────────────────────────────────── */

/**
 * Merge every `*.json` in the spec directory. Files are additive: a later
 * file may add screens, or add axes to an existing screen by id. The
 * measurement team's `/downloads/ref-spec/` maps in through the same shape.
 */
export function loadSpec() {
  const spec = { reference: "", navs: {}, screens: [], tokens: {}, meta: {} };
  if (!existsSync(SPEC_DIR)) return spec;
  const files = readdirSync(SPEC_DIR).filter((f) => f.endsWith(".json")).sort();
  for (const file of files) {
    let part;
    try {
      part = JSON.parse(readFileSync(join(SPEC_DIR, file), "utf8"));
    } catch (err) {
      throw new Error(`spec file ${file} is not valid JSON: ${err.message}`);
    }
    spec.meta[file] = part.measured_at || part.source || null;
    if (part.reference) spec.reference = part.reference;
    Object.assign(spec.navs, part.navs || {});
    Object.assign(spec.tokens, part.tokens || {});
    for (const s of part.screens || []) {
      const at = spec.screens.findIndex((x) => x.id === s.id);
      if (at === -1) spec.screens.push({ ...s });
      else {
        const merged = { ...spec.screens[at] };
        for (const [k, v] of Object.entries(s)) {
          merged[k] = Array.isArray(v) && Array.isArray(merged[k]) ? [...merged[k], ...v] : v;
        }
        spec.screens[at] = merged;
      }
    }
  }
  return spec;
}

/* ── text ──────────────────────────────────────────────────────────────── */

/** Whitespace-normalised text. Arabic letters are never rewritten: parity is literal. */
export const norm = (s) => String(s ?? "").replace(/\u00a0/g, " ").replace(/[\u200e\u200f\u202a-\u202e]/g, "").replace(/\s+/g, " ").trim();

export const quote = (v) => (typeof v === "string" ? `"${v}"` : JSON.stringify(v));

/** First index where two lists differ, or -1. */
export function firstDiff(expected, actual) {
  const n = Math.max(expected.length, actual.length);
  for (let i = 0; i < n; i++) if (expected[i] !== actual[i]) return i;
  return -1;
}

export function describeDiff(expected, actual) {
  const i = firstDiff(expected, actual);
  if (i === -1) return "identical";
  return `أول اختلاف عند البند ${i + 1}`;
}

/* ── colours, radii, shadows ───────────────────────────────────────────── */

export function parseColor(value) {
  const s = String(value || "").trim();
  let m = s.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\s*\)$/i);
  if (m) return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] };
  m = s.match(/^#([0-9a-f]{3,8})$/i);
  if (m) {
    const h = m[1];
    const expand = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
    return {
      r: parseInt(expand.slice(0, 2), 16),
      g: parseInt(expand.slice(2, 4), 16),
      b: parseInt(expand.slice(4, 6), 16),
      a: expand.length === 8 ? parseInt(expand.slice(6, 8), 16) / 255 : 1,
    };
  }
  return null;
}

/** Same colour within a channel tolerance (default 0: exact). */
export function sameColor(a, b, tolerance = 0) {
  const x = parseColor(a);
  const y = parseColor(b);
  if (!x || !y) return norm(a) === norm(b);
  return (
    Math.abs(x.r - y.r) <= tolerance &&
    Math.abs(x.g - y.g) <= tolerance &&
    Math.abs(x.b - y.b) <= tolerance &&
    Math.abs(x.a - y.a) <= 0.02
  );
}

export const px = (v) => (v === "0px" || v === 0 ? 0 : parseFloat(String(v)) || 0);

export function sameShadow(a, b, tolerance = 1) {
  const parts = (s) =>
    String(s || "none")
      .split(/,(?![^(]*\))/)
      .map((one) => {
        const t = one.trim();
        if (t === "none") return { none: true };
        const nums = t.match(/-?[\d.]+px/g) || [];
        const color = t.replace(/-?[\d.]+px/g, "").trim();
        return { nums: nums.map(parseFloat), color: parseColor(color) || { r: 0, g: 0, b: 0, a: 0 } };
      });
  // Tailwind composes box-shadow from ring layers; the unused ones are fully
  // transparent and add nothing visible. Drop them before comparing.
  const visible = (list) => list.filter((x) => !x.none && (x.color.a > 0.01 || x.nums.some((n) => n !== 0)));
  const A = visible(parts(a));
  const B = visible(parts(b));
  if (A.length !== B.length) return false;
  return A.every((x, i) => {
    const y = B[i];
    if (x.none || y.none) return Boolean(x.none && y.none);
    // `20px` and `20px 0px` are the same shadow: compare up to the shorter list.
    const width = Math.min(x.nums.length, y.nums.length);
    const numsOk = x.nums.slice(0, width).every((n, k) => Math.abs(n - y.nums[k]) <= tolerance);
    const colorOk =
      Math.abs(x.color.r - y.color.r) <= 6 &&
      Math.abs(x.color.g - y.color.g) <= 6 &&
      Math.abs(x.color.b - y.color.b) <= 6 &&
      Math.abs(x.color.a - y.color.a) <= 0.06;
    return numsOk && colorOk;
  });
}

/* ── auth ──────────────────────────────────────────────────────────────── */

const CREDENTIALS = {
  student: () => ({
    email: process.env.DEMO_STUDENT || "student@dros-math.com",
    password: process.env.DEMO_USER_PASSWORD,
  }),
  parent: () => ({
    email: process.env.DEMO_PARENT || "parent@dros-math.com",
    password: process.env.DEMO_USER_PASSWORD,
  }),
  admin: () => ({
    email: process.env.ADMIN_EMAIL || "admin",
    password: process.env.ADMIN_PASSWORD || "Adm1nDros!2026",
  }),
};

const cookieCache = new Map();

/** Session cookie string for a role, or null. Guest needs none. */
export async function cookieFor(role) {
  if (!role || role === "guest") return null;
  if (cookieCache.has(role)) return cookieCache.get(role);
  const creds = CREDENTIALS[role];
  if (!creds) throw new Error(`unknown role in spec: ${role}`);
  const { email, password } = creds();
  if (!password) {
    cookieCache.set(role, null);
    return null;
  }
  const res = await fetch(BASE + "/api/v1/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const raw = (res.headers.getSetCookie?.() || []).find((c) => c.startsWith("dros_session="));
  const cookie = raw ? raw.split(";")[0] : null;
  cookieCache.set(role, cookie);
  return cookie;
}

export async function applyRole(page, role) {
  const cookie = await cookieFor(role);
  if (role && role !== "guest" && !cookie) return false;
  if (cookie) {
    const [name, ...rest] = cookie.split("=");
    await page.setCookie({ name, value: rest.join("="), url: BASE + "/" });
  }
  return true;
}

/* ── browser ───────────────────────────────────────────────────────────── */

export async function withPage(run, { width = 1440, height = 900 } = {}) {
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

const CONSOLE_NOISE = [/favicon/i, /Download the React DevTools/i, /\[Fast Refresh\]/i];

export function watchConsole(page) {
  const errors = [];
  const failed = [];
  const onConsole = (msg) => {
    if (msg.type() !== "error") return;
    const text = msg.text();
    if (CONSOLE_NOISE.some((re) => re.test(text))) return;
    errors.push(text.slice(0, 300));
  };
  const onPageError = (err) => {
    const text = String(err && err.message ? err.message : err);
    if (CONSOLE_NOISE.some((re) => re.test(text))) return;
    errors.push(text.slice(0, 300));
  };
  // A console "Failed to load resource" hides which endpoint answered 4xx.
  // Record the request itself so a gate can name it.
  const onResponse = (res) => {
    const status = res.status();
    if (status < 400) return;
    const req = res.request();
    failed.push(`${status} ${req.method()} ${res.url().replace(BASE, "")}`);
  };
  page.on("console", onConsole);
  page.on("pageerror", onPageError);
  page.on("response", onResponse);
  return {
    reset: () => {
      errors.splice(0, errors.length);
      failed.splice(0, failed.length);
    },
    read: () => [...errors],
    failedRequests: () => [...failed],
    stop: () => {
      page.off("console", onConsole);
      page.off("pageerror", onPageError);
      page.off("response", onResponse);
    },
  };
}

/**
 * Open one screen as its role. Returns the response status and the console
 * errors that appeared while the page loaded, so a gate can judge both.
 */
const GUEST_NOISE = [/Failed to load resource: the server responded with a status of 401/i];

export async function openScreen(page, screen, { console: consoleWatch } = {}) {
  const role = screen.role || "guest";
  const authed = await applyRole(page, role);
  if (!authed) return { status: 0, errors: [], missingLogin: true };
  if (consoleWatch) consoleWatch.reset();
  // `networkidle2` never settles on the dashboard: the shell polls for
  // notifications, so the page is never "idle". Wait for the DOM, then give
  // the client components a beat to paint.
  let res = null;
  let failure = "";
  for (let attempt = 0; attempt < 2 && !res; attempt++) {
    try {
      res = await page.goto(BASE + screen.path, { waitUntil: "domcontentloaded", timeout: 30000 });
    } catch (err) {
      failure = String(err && err.message ? err.message : err);
      await new Promise((r) => setTimeout(r, 400));
    }
  }
  if (!res) return { status: 0, errors: [failure], navigateFailed: true };
  await new Promise((r) => setTimeout(r, 400));
  await page.evaluate(() => document.fonts && document.fonts.ready).catch(() => {});
  let errors = consoleWatch ? consoleWatch.read() : [];
  // A guest page probing for a session answers 401 by design; that is not a defect.
  if (role === "guest") errors = errors.filter((e) => !GUEST_NOISE.some((re) => re.test(e)));
  // A component from the page we just left can land a fetch right after the
  // cookie changed, and the new screen gets blamed for its 403. Keep only the
  // failures this document itself asked for: they appear in its resource timing.
  let failedRequests = consoleWatch ? consoleWatch.failedRequests() : [];
  const ownResources = await page
    .evaluate(() => performance.getEntriesByType("resource").map((e) => e.name))
    .catch(() => []);
  const own = (line) => {
    const url = line.split(" ").slice(2).join(" ");
    return ownResources.some((r) => r === BASE + url || r.endsWith(url));
  };
  failedRequests = failedRequests.filter(own);
  if (role === "guest") failedRequests = failedRequests.filter((f) => !f.startsWith("401 "));
  if (failedRequests.length === 0) errors = errors.filter((e) => !/Failed to load resource/i.test(e));
  return { status: res ? res.status() : 0, errors, failedRequests };
}

/* ── the gate itself ───────────────────────────────────────────────────── */

const DIM = "\u001b[2m";
const RED = "\u001b[31m";
const GREEN = "\u001b[32m";
const YELLOW = "\u001b[33m";
const OFF = "\u001b[0m";
const useColor = process.stdout.isTTY && !process.env.NO_COLOR;

export function gate(id, title) {
  const results = [];
  const started = Date.now();
  console.log(`${id} · ${title}`);
  console.log(`${DIM}base ${BASE} · spec ${SPEC_DIR}${OFF}`);

  /**
   * One assertion. `screen` is the path, `element` names what was looked at,
   * and expected/actual are printed on their own lines so a failure says
   * exactly which screen, which element, what we wanted and what is there.
   */
  const check = ({ screen, element, ok, expected, actual, note, kind = "fail" }) => {
    results.push({ ok: Boolean(ok), kind, screen, element, expected, actual, note });
    if (ok) {
      const line = `${useColor ? GREEN : ""}ok  ${useColor ? OFF : ""} ${screen} · ${element}${note ? ` — ${note}` : ""}`;
      console.log(line);
      return true;
    }
    const head = kind === "unmeasured" ? "غير مقيس" : "FAIL";
    const paint = kind === "unmeasured" ? YELLOW : RED;
    console.log(`${useColor ? paint : ""}${head}${useColor ? OFF : ""} ${screen} · ${element}`);
    if (expected !== undefined) console.log(`       المتوقع: ${quote(expected)}`);
    if (actual !== undefined) console.log(`       الفعلي:  ${quote(actual)}`);
    if (note) console.log(`       ${note}`);
    return false;
  };

  const info = (message) => console.log(`${DIM}info${OFF} ${message}`);
  const unmeasured = ({ screen, element, note }) =>
    check({ screen, element, ok: false, kind: "unmeasured", note });

  /** Nothing at all was measurable: exit 2, never a green. */
  const finish = ({ passed, failed, unverified }) => {
    const failedCount = results.filter((r) => !r.ok && r.kind === "fail").length;
    const unmeasuredCount = results.filter((r) => r.kind === "unmeasured").length;
    const okCount = results.filter((r) => r.ok).length;
    const ms = Date.now() - started;
    console.log("");
    if (failedCount > 0) {
      console.log(`${id} FAILED — ${failedCount} مخالفة، ${okCount} سليم، ${unmeasuredCount} غير مقيس (${ms}ms)`);
    } else if (okCount === 0) {
      console.log(`${id} UNMEASURED — مفيش ولا بند مقيس (${ms}ms). المحتاج: ${passed || "spec مقيس"}`);
    } else {
      console.log(`${id} passed — ${okCount} بند سليم${unmeasuredCount ? `، ${unmeasuredCount} غير مقيس` : ""} (${ms}ms)`);
    }
    const payload = {
      gate: id,
      base: BASE,
      ms,
      ok: failedCount === 0 && okCount > 0,
      failed: failedCount,
      passed: okCount,
      unmeasured: unmeasuredCount,
      results,
    };
    if (process.env.PARITY_JSON) writeFileSync(process.env.PARITY_JSON, JSON.stringify(payload, null, 2));
    if (failedCount > 0) process.exit(1);
    if (okCount === 0) process.exit(2);
    process.exit(0);
  };

  return { check, info, unmeasured, finish, results };
}

/**
 * Screens that carry a given axis in the spec. `PARITY_SCREENS=home,courses`
 * narrows any gate to those screen ids, so a long gate can be run in slices.
 */
export const screensWith = (spec, key) => {
  const only = (process.env.PARITY_SCREENS || "").split(",").map((s) => s.trim()).filter(Boolean);
  return spec.screens.filter(
    (s) => s[key] !== undefined && s[key] !== null && s[key] !== false && (only.length === 0 || only.includes(s.id)),
  );
};

/** A screen's human label for output: its path, plus its id when they differ. */
export const label = (screen) => screen.path;
