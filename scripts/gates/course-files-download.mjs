/**
 * G29 — a course memo can actually be downloaded from the course page.
 *
 * The course page listed the memos as plain text: the file existed, the gated
 * delivery route existed, and nothing on the page linked the two. This uploads a
 * memo through the admin API, opens the real course page, follows the link it
 * renders and checks the bytes come back as an attachment. It removes the file
 * again at the end.
 */
import { withPage } from "./lib/browser.mjs";

const BASE = process.env.BASE || "http://localhost:3000";
const ADMIN = process.env.ADMIN_EMAIL || "admin";
const PASS = process.env.ADMIN_PASSWORD || "Adm1nDros!2026";
let fail = 0;
const check = (name, ok, detail) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? " — " + detail : ""}`);
  if (!ok) fail++;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const DEMO_EMAIL = process.env.DEMO_EMAIL || "student@dros-math.com";
const DEMO_PASS = process.env.DEMO_USER_PASSWORD || "StudentDros!2026";

async function signIn(page, email, password) {
  await page.goto(BASE + "/api/v1/auth/logout", { waitUntil: "domcontentloaded", timeout: 60000 }).catch(() => {});
  await page.goto(BASE + "/login", { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.type('input[type="email"], input[autocomplete="username"]', email);
  await page.type('input[type="password"]', password);
  await Promise.all([
    page.waitForNavigation({ waitUntil: "domcontentloaded", timeout: 60000 }).catch(() => {}),
    page.click('button[type="submit"]'),
  ]);
}

await withPage(
  async (page) => {
    /* The memo list lives in the lesson room, so the gate has to measure a
       course the demo student actually owns: it asks that student first. */
    await signIn(page, DEMO_EMAIL, DEMO_PASS);
    await page.goto(BASE + "/dashboard/courses", { waitUntil: "domcontentloaded", timeout: 60000 });
    await sleep(1500);
    const ownedSlug = await page.evaluate(() => {
      const hrefs = [...document.querySelectorAll('a[href*="/courses/"]')].map((a) => a.getAttribute("href") || "");
      for (const h of hrefs) {
        const parts = h.split("?")[0].split("/").filter(Boolean);
        const i = parts.indexOf("courses");
        if (i >= 0 && parts[i + 1] && !parts[i + 1].startsWith("?")) return parts[i + 1];
      }
      return null;
    });
    check("the demo student owns a course", Boolean(ownedSlug), ownedSlug ?? "none");
    if (!ownedSlug) {
      console.log(`course file download verification failed (${fail})`);
      process.exit(1);
    }
    await signIn(page, ADMIN, PASS);
    await page.goto(BASE + "/admin", { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForFunction(() => document.body.innerText.includes("الكورسات"), { timeout: 40000 }).catch(() => {});
    await sleep(2000);

    const title = "مذكرة بوابة التحميل 1218";
    const setup = await page.evaluate(async ({ title, ownedSlug }) => {
      let courses = [];
      for (let i = 0; i < 6 && courses.length === 0; i++) {
        const res = await fetch("/api/v1/admin/courses");
        const json = await res.json().catch(() => null);
        courses = json?.data?.courses ?? [];
        if (courses.length === 0) await new Promise((r) => setTimeout(r, 800));
      }
      const course = courses.find((c) => c.slug === ownedSlug) ?? courses.find((c) => c.status === "published") ?? courses[0];
      if (!course) return { error: "no course" };
      const form = new FormData();
      form.append("courseId", course.id);
      form.append("title", title);
      form.append("kind", "book");
      form.append("isFreePreview", "true");
      form.append("file", new File([new TextEncoder().encode("%PDF-1.4 gate memo\n")], "gate-memo.pdf", { type: "application/pdf" }));
      const up = await fetch("/api/v1/admin/course-files", { method: "POST", body: form });
      const upJson = await up.json().catch(() => null);
      return {
        courseSlug: course.slug,
        uploadStatus: up.status,
        fileId: upJson?.data?.file?.id ?? null,
        uploadError: upJson?.error?.code ?? null,
      };
    }, { title, ownedSlug });
    check("a memo can be uploaded for a course", setup.uploadStatus === 201 && Boolean(setup.fileId), JSON.stringify(setup));
    if (!setup.fileId) {
      console.log(`course file download verification failed (${fail})`);
      process.exit(1);
    }

    /* The memo list moved off the course page by owner decision: it is measured
       in the lesson room now, signed in as the student who owns the course. */
    await signIn(page, DEMO_EMAIL, DEMO_PASS);
    await page.goto(`${BASE}/dashboard/courses/${setup.courseSlug}?lesson=1`, { waitUntil: "domcontentloaded", timeout: 60000 });
    await sleep(1200);
    const rendered = await page.evaluate((title) => {
      const rows = [...document.querySelectorAll("li")];
      const row = rows.find((r) => (r.innerText || "").includes(title));
      const link = row?.querySelector('a[href^="/api/v1/files/"]');
      return { rowFound: Boolean(row), href: link?.getAttribute("href") ?? null };
    }, title);
    check("the lesson room shows the memo", rendered.rowFound);
    check("the memo row is a download link", Boolean(rendered.href), rendered.href ?? "no link");

    if (rendered.href) {
      const dl = await page.evaluate(async (href) => {
        const res = await fetch(href);
        const blob = await res.blob();
        return { status: res.status, disposition: res.headers.get("content-disposition"), bytes: blob.size };
      }, rendered.href);
      check("following the link downloads the memo", dl.status === 200 && dl.bytes > 0, JSON.stringify(dl));
      check("the download arrives as an attachment", String(dl.disposition || "").includes("attachment"), String(dl.disposition));
    }

    await signIn(page, ADMIN, PASS);
    await page.goto(BASE + "/admin", { waitUntil: "domcontentloaded", timeout: 60000 }).catch(() => {});
    const cleanup = await page.evaluate(async (id) => {
      const res = await fetch(`/api/v1/admin/course-files/${id}`, { method: "DELETE" });
      return res.status;
    }, setup.fileId);
    check("the gate removes its own upload", cleanup === 200, String(cleanup));
  },
  { width: 1440, height: 1000 },
);

console.log(fail === 0 ? "course file download verification passed" : `course file download verification failed (${fail})`);
process.exit(fail === 0 ? 0 : 1);
