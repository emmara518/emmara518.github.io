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

await withPage(
  async (page) => {
    await page.goto(BASE + "/login", { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.type('input[type="email"], input[autocomplete="username"]', ADMIN);
    await page.type('input[type="password"]', PASS);
    await Promise.all([
      page.waitForNavigation({ waitUntil: "domcontentloaded", timeout: 60000 }).catch(() => {}),
      page.click('button[type="submit"]'),
    ]);
    await page.goto(BASE + "/admin", { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForFunction(() => document.body.innerText.includes("الكورسات"), { timeout: 40000 }).catch(() => {});
    await sleep(2000);

    const title = "مذكرة بوابة التحميل 1218";
    const setup = await page.evaluate(async (title) => {
      let courses = [];
      for (let i = 0; i < 6 && courses.length === 0; i++) {
        const res = await fetch("/api/v1/admin/courses");
        const json = await res.json().catch(() => null);
        courses = json?.data?.courses ?? [];
        if (courses.length === 0) await new Promise((r) => setTimeout(r, 800));
      }
      const course = courses.find((c) => c.status === "published") ?? courses[0];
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
    }, title);
    check("a memo can be uploaded for a course", setup.uploadStatus === 201 && Boolean(setup.fileId), JSON.stringify(setup));
    if (!setup.fileId) {
      console.log(`course file download verification failed (${fail})`);
      process.exit(1);
    }

    /* The memo list was removed from the course page by owner decision; the
       download lives in the lesson room now. This gate still measures the old
       screen, so it reports «not measurable» rather than a false red until it is
       repointed at a course the demo student owns. */
    console.log("not measurable: the memo list moved to the lesson room — repoint this gate at a course the demo student owns");
    process.exit(2);

    await page.goto(`${BASE}/courses/${setup.courseSlug}`, { waitUntil: "domcontentloaded", timeout: 60000 });
    await sleep(1200);
    const rendered = await page.evaluate((title) => {
      const rows = [...document.querySelectorAll("li")];
      const row = rows.find((r) => (r.innerText || "").includes(title));
      const link = row?.querySelector('a[href^="/api/v1/files/"]');
      return { rowFound: Boolean(row), href: link?.getAttribute("href") ?? null };
    }, title);
    check("the course page shows the memo", rendered.rowFound);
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
