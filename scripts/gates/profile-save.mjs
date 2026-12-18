/**
 * G33 — «حفظ» في الملف الشخصي بيكتب اللي الطالب كتبه فعلًا.
 *
 * الفورم القديم كان بيبعت `PUT /api/v1/me/preferences` بجسم `{}`، والسيرفر
 * يرد 200 لأن الـschema كان بيقبل object فاضي، فالشاشة تقول «تم الحفظ» وتقفل
 * والصف ما اتغيرش. البوابة دي بتشتغل على الشاشة الحقيقية (تعديل → كتابة اسم
 * جديد → حفظ) وبعدها تقرا القيمة من `GET /api/v1/me/profile`: لو الاسم ما
 * اتغيرش، البوابة حمرا حتى لو الشاشة قالت «تم الحفظ».
 *
 * CHECK: node scripts/gates/profile-save.mjs
 * EXPECT: profile save verification passed
 */
import { withPage } from "./lib/browser.mjs";
import { readCalls, recordFetch } from "./lib/form.mjs";

const BASE = process.env.BASE || "http://localhost:3000";
const PASS = process.env.DEMO_USER_PASSWORD || "DemoDros!2026";
const EMAIL = process.env.DEMO_STUDENT || "student@dros-math.com";
let fail = 0;
const check = (name, ok, detail) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? " — " + detail : ""}`);
  if (!ok) fail++;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** cookie jar للقراءة من الـAPI بنفس جلسة المتصفح */
let cookie = "";

async function api(path, init = {}) {
  const res = await fetch(BASE + path, {
    ...init,
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}), ...(init.headers || {}) },
  });
  const body = await res.json().catch(() => null);
  const set = res.headers.getSetCookie?.() ?? [];
  if (set.length) cookie = set.map((c) => c.split(";")[0]).join("; ");
  return { status: res.status, body, data: body?.data ?? null, code: body?.error?.code ?? null };
}

const login = await api("/api/v1/auth/login", {
  method: "POST",
  body: JSON.stringify({ email: EMAIL, password: PASS }),
});
check("the demo student can sign in", login.status === 200, JSON.stringify({ status: login.status, code: login.code }));
if (login.status !== 200) {
  console.log(`profile save verification failed (${fail})`);
  process.exit(1);
}

const before = await api("/api/v1/me/profile");
check("GET /me/profile returns the signed-in account", before.status === 200 && before.data?.profile?.email === EMAIL, JSON.stringify({ status: before.status }));
const originalName = before.data?.profile?.name ?? "";
const originalPhone = before.data?.profile?.phone ?? "";

// الجسم الفاضي مرفوض: ده اللي كان بيعدّي ويرد 200 ويكتب «تم الحفظ».
const empty = await api("/api/v1/me/profile", { method: "PUT", body: JSON.stringify({}) });
check("an empty update body is refused", empty.status === 422 || empty.status === 400, JSON.stringify({ status: empty.status, code: empty.code }));

const badPhone = await api("/api/v1/me/profile", { method: "PUT", body: JSON.stringify({ phone: "123" }) });
check("an Egyptian mobile that is too short is refused", badPhone.status === 422 || badPhone.status === 400, JSON.stringify({ status: badPhone.status, code: badPhone.code }));

// بريد حساب تاني: لازم 409 ومايتكتبش
const otherEmail = process.env.DEMO_OTHER_EMAIL || "omar@dros-math.com";
const clash = await api("/api/v1/me/profile", { method: "PUT", body: JSON.stringify({ email: otherEmail }) });
check("another account's email is refused", clash.status === 409, JSON.stringify({ status: clash.status, code: clash.code }));
const afterClash = await api("/api/v1/me/profile");
check("a refused email leaves the stored email alone", afterClash.data?.profile?.email === EMAIL, afterClash.data?.profile?.email);

// الشاشة الحقيقية: تعديل → اسم جديد → حفظ
const stamp = "اسم تجريبي " + Date.now().toString().slice(-5);
await withPage(async (page) => {
  page.on("pageerror", (e) => console.log("info pageerror:", String(e).slice(0, 200)));
  await page.goto(BASE + "/login", { waitUntil: "domcontentloaded", timeout: 60000 });
  // The auth screen's input attributes change with the design; address the form by position.
  await page.waitForSelector("form input", { timeout: 30000 });
  const loginInputs = await page.$$("form input");
  await loginInputs[0].type(EMAIL);
  await loginInputs[1].type(PASS);
  await Promise.all([
    page.waitForNavigation({ waitUntil: "domcontentloaded", timeout: 60000 }).catch(() => {}),
    page.click('button[type="submit"]'),
  ]);

  await page.goto(BASE + "/dashboard/settings?tab=profile", { waitUntil: "domcontentloaded", timeout: 60000 });
  // الفورم client-side: لازم الصفحة تخلص hydration قبل ما «تعديل» تفتح حاجة
  await page.waitForFunction(() => document.body.innerText.includes("عضو منذ"), { timeout: 30000 }).catch(() => {});
  await sleep(2500);
  const opened = await page.evaluate(() => {
    const btn = [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "تعديل");
    btn?.click();
    return Boolean(btn);
  });
  check("the profile card offers «تعديل»", opened);
  // الفورم هو الوحيد اللي فيه input موبايل (type=tel)
  await page
    .waitForFunction(() => [...document.querySelectorAll("form")].some((f) => f.querySelector('input[type="email"]')), { timeout: 20000 })
    .catch(() => {});

  const typed = await page.evaluate((stamp) => {
    const form = [...document.querySelectorAll("form")].find((f) => f.querySelector('input[type="email"]'));
    // حقل الاسم هو أول input في الفورم (بيتعمل من غير type attribute)
    const el = form?.querySelector("input");
    if (!el) return null;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    setter?.call(el, stamp);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    return el.value;
  }, stamp);
  check("the name field takes the new value", typed === stamp, String(typed));

  await recordFetch(page);
  await page.evaluate(() => {
    const form = [...document.querySelectorAll("form")].find((f) => f.querySelector('input[type="email"]'));
    form?.requestSubmit();
  });
  await page
    .waitForFunction(() => ![...document.querySelectorAll("form")].some((f) => f.querySelector('input[type="email"]')), { timeout: 20000 })
    .catch(() => {});
  await sleep(2000);

  const calls = await readCalls(page);
  check(
    "the form sends the edit to /api/v1/me/profile",
    calls.some((c) => c.includes("/api/v1/me/profile") && c.includes("PUT")),
    JSON.stringify(calls.filter((c) => c.includes("/me/"))),
  );
  const shownInCard = await page.evaluate((stamp) => document.body.innerText.includes(stamp), stamp);
  check("the card shows the saved name without a reload", shownInCard);
});

const after = await api("/api/v1/me/profile");
check("the typed name is what the API returns afterwards", after.data?.profile?.name === stamp, `${JSON.stringify(after.data?.profile?.name)} vs ${stamp}`);

// نرجّع الاسم الأصلي عشان البوابة تتكرر
const restore = await api("/api/v1/me/profile", { method: "PUT", body: JSON.stringify({ name: originalName, phone: originalPhone }) });
const restored = await api("/api/v1/me/profile");
check("the original name can be restored", restore.status === 200 && restored.data?.profile?.name === originalName, JSON.stringify({ status: restore.status, name: restored.data?.profile?.name }));

console.log(fail === 0 ? "profile save verification passed" : `profile save verification failed (${fail})`);
process.exit(fail === 0 ? 0 : 1);
