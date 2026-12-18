/**
 * G10 — subscription content is unreachable without an active subscription.
 *
 * Proves, against a running build:
 *   1. the public course API carries no lesson text and no youtube id, for anyone
 *   2. the public course page HTML carries no locked lesson text and no youtube id
 *   3. the paid-content route answers 401 to a guest and 403 to a signed-in
 *      student with no subscription, and 200 to a subscribed student
 *   4. the learning room RSC payload of a non-subscriber carries no youtube id
 *   5. the gated file route refuses a non-subscriber
 *   6. nothing under public/ is course content (no booklet reachable by path)
 *
 * Run against a local production build with the demo seed:
 *   BASE=http://localhost:3000 DEMO_USER_PASSWORD=... node scripts/gates/paywall.mjs
 */
import { readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const BASE = process.env.BASE || "http://localhost:3000";
const EMAIL = process.env.DEMO_STUDENT || "student@dros-math.com";
const PASS = process.env.DEMO_USER_PASSWORD;

let fail = 0;
const check = (name, ok, detail) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? " — " + detail : ""}`);
  if (!ok) fail++;
};

const cookieOf = (res) =>
  (res.headers.getSetCookie?.() || []).find((c) => c.startsWith("dros_session="))?.split(";")[0];

const login = async (email, password) => {
  const r = await fetch(BASE + "/api/v1/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  return cookieOf(r);
};

/* ── a subscriber, and a signed-in stranger with no subscription ── */
const subscriber = await login(EMAIL, PASS);
check("demo student can sign in", Boolean(subscriber));

const strangerEmail = `paywall.probe.${Date.now()}@dros-test.com`;
const reg = await fetch(BASE + "/api/v1/auth/register", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ name: "Paywall Probe", email: strangerEmail, password: "ProbeDros!2026" }),
});
const stranger = cookieOf(reg);
check("a student with no subscription can sign in", Boolean(stranger), String(reg.status));

/* ── 1. the public API carries no paid payload ── */
const catalog = await (await fetch(BASE + "/api/v1/courses")).json();
const allCourses = catalog.data?.courses ?? [];
check("catalog has a published course", allCourses.length > 0, `${allCourses.length} courses`);

// The course under test is one the demo student actually owns, so the same
// route can be shown refusing a stranger and serving a subscriber.
let course = null;
let paidRes = null;
for (const c of allCourses) {
  const r = await fetch(`${BASE}/api/v1/courses/${c.slug}/content`, { headers: { cookie: subscriber } });
  if (r.status !== 200) continue;
  const body = await r.clone().json().catch(() => ({}));
  // 200 is no longer proof of ownership: a free-preview lesson answers 200 to
  // anyone. The course under test is the one this student is actually enrolled in.
  if (body?.data?.enrolled === true) {
    course = c;
    paidRes = r;
    break;
  }
}
check("the demo student owns at least one course", Boolean(course), course?.slug ?? "none");

const guestRaw = await (await fetch(`${BASE}/api/v1/courses/${course.slug}`)).text();
const guest = JSON.parse(guestRaw);
const guestLessons = guest.data?.lessons ?? [];
check("public course API lists the curriculum", guestLessons.length > 0, `${guestLessons.length} lessons`);
check(
  "no lesson text in the public course API",
  guestLessons.every((l) => !("description" in l) && !l.content),
);
const paidIdsInPublic = guestLessons
  .filter((l) => !l.isFreePreview)
  .flatMap((l) => (l.videos ?? []).map((v) => v.youtubeVideoId))
  .filter(Boolean);
check("no paid youtube id in the public course API", paidIdsInPublic.length === 0, `${paidIdsInPublic.length} leaked`);
const freeLessons = guestLessons.filter((l) => l.isFreePreview);
if (freeLessons.length > 0) {
  const freePlayable = freeLessons.flatMap((l) => (l.videos ?? []).map((v) => v.youtubeVideoId)).filter(Boolean);
  check("the free-preview lesson keeps its embed id in the public API", freePlayable.length > 0, `${freePlayable.length} ids`);
}
check(
  "the course really has locked lessons to protect",
  guestLessons.some((l) => !l.unlocked),
  `${guestLessons.filter((l) => !l.unlocked).length} locked`,
);

/* ── 3. the paid route is refused to everyone without a subscription ── */
const guestContent = await fetch(`${BASE}/api/v1/courses/${course.slug}/content`);
check("guest gets 401 from the paid-content route", guestContent.status === 401, String(guestContent.status));

const strangerContent = await fetch(`${BASE}/api/v1/courses/${course.slug}/content`, {
  headers: { cookie: stranger },
});
const strangerBody = await strangerContent.json().catch(() => ({}));
const freeIds = guestLessons.filter((l) => l.isFreePreview).map((l) => l.id);
const strangerLessons = strangerBody?.data?.lessons ?? [];

// The free-preview lesson is the public hook and MUST keep working: a regression
// here makes the course page advertise a lesson nobody can play.
if (freeIds.length > 0) {
  check(
    "a signed-in non-subscriber still gets the free-preview lesson (200)",
    strangerContent.status === 200,
    String(strangerContent.status),
  );
  check(
    "only free-preview lessons are in that payload",
    strangerLessons.length > 0 && strangerLessons.every((l) => freeIds.includes(l.id)),
    `${strangerLessons.length} lessons, ${freeIds.length} free`,
  );
  const freeVideoIds = strangerLessons.flatMap((l) => (l.videos ?? []).map((v) => v.youtubeVideoId)).filter(Boolean);
  check("the free-preview lesson carries a playable id", freeVideoIds.length > 0, `${freeVideoIds.length} ids`);
} else {
  check(
    "a course with no free preview refuses a non-subscriber with 403 NOT_ENROLLED",
    strangerContent.status === 403 && strangerBody?.error?.code === "NOT_ENROLLED",
    `${strangerContent.status} ${strangerBody?.error?.code ?? ""}`,
  );
}

const paid = await paidRes.json().catch(() => ({}));
const paidLessons = paid.data?.lessons ?? [];
const lockedIds = new Set(guestLessons.filter((l) => !l.unlocked).map((l) => l.id));
const lockedVideoIds = paidLessons
  .filter((l) => lockedIds.has(l.id))
  .flatMap((l) => (l.videos ?? []).map((v) => v.youtubeVideoId))
  .filter(Boolean);
check("subscriber gets the paid content (200)", paidRes.status === 200, String(paidRes.status));
const descriptions = paidLessons.map((l) => (l.description ?? "").trim()).filter((d) => d.length >= 20);
const videoIds = paidLessons.flatMap((l) => (l.videos ?? []).map((v) => v.youtubeVideoId)).filter(Boolean);
check("paid content really carries lesson text", descriptions.length > 0, `${descriptions.length} lessons`);
check("paid content really carries youtube ids", videoIds.length > 0, `${videoIds.length} videos`);

/* ── 2. the public page HTML carries no paid payload ── */
const pageHtml = await (await fetch(`${BASE}/courses/${course.slug}`)).text();
const lockedText = paidLessons.filter((l) => lockedIds.has(l.id)).map((l) => (l.description ?? "").trim()).filter((d) => d.length >= 20);
const leakedText = lockedText.filter((d) => pageHtml.includes(d));
check("no locked lesson text in the public course page", leakedText.length === 0, `${leakedText.length}/${lockedText.length} leaked`);
check("locked lessons really carry video ids to protect", lockedVideoIds.length > 0, `${lockedVideoIds.length} videos`);
const freeVideoIdsPublic = guestLessons
  .filter((l) => l.isFreePreview)
  .flatMap((l) => (l.videos ?? []).map((v) => v.youtubeVideoId))
  .filter(Boolean);
const leakedIds = lockedVideoIds.filter((id) => pageHtml.includes(id) && !freeVideoIdsPublic.includes(id));
check("no locked youtube id in the public course page", leakedIds.length === 0, leakedIds.length ? `${leakedIds.length} leaked` : "");

/* ── 4. the learning room RSC payload of a non-subscriber ── */
const room = await fetch(`${BASE}/dashboard/courses/${course.slug}`, {
  headers: { cookie: stranger },
  redirect: "manual",
});
const roomBody = await room.text();
const roomLeaks = lockedVideoIds.filter((id) => roomBody.includes(id) && !freeVideoIdsPublic.includes(id));
check(
  "no youtube id in a non-subscriber's learning room payload",
  room.status === 200 && roomLeaks.length === 0,
  `${room.status}${roomLeaks.length ? `, ${roomLeaks.length} leaked` : ""}`,
);
const roomTextLeaks = descriptions.filter((d) => roomBody.includes(d));
check("no lesson text in a non-subscriber's learning room payload", roomTextLeaks.length === 0);

/* ── 5. the gated file route ── */
const file = (paid.data?.files ?? []).find((f) => !f.isFreePreview);
if (file) {
  const asGuest = await fetch(BASE + file.downloadUrl);
  check("guest gets 401 from the file route", asGuest.status === 401, String(asGuest.status));
  const asStranger = await fetch(BASE + file.downloadUrl, { headers: { cookie: stranger } });
  check("non-subscriber gets 403 from the file route", asStranger.status === 403, String(asStranger.status));
} else {
  check("a paid file exists to test the file route", false, "no course_files rows in the seed");
}

/* ── 6. public/ holds no course content ── */
const CONTENT_EXT = /\.(pdf|docx?|xlsx?|pptx?|zip|rar|7z|txt)$/i;
const offenders = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (CONTENT_EXT.test(name)) offenders.push(p);
  }
};
walk(resolve(process.cwd(), "public"));
check("no booklet or document under public/", offenders.length === 0, offenders.join(", "));

console.log(fail === 0 ? "paywall verification passed" : `paywall verification failed (${fail})`);
process.exit(fail === 0 ? 0 : 1);
