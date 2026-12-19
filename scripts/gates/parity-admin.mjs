/**
 * PARITY-ADMIN — the admin panel must feel like the same product as the
 * reference panel (mr-mohamed-saeed.com). These gates are the acceptance
 * criteria: labels, order, screens, tables, fields, live controls, the measured
 * style values and the phone layout.
 *
 * Run against a production build:
 *   BASE=http://localhost:3000 ADMIN_EMAIL=... ADMIN_PASSWORD=... node scripts/gates/parity-admin.mjs
 *
 * Every check prints `ok` or `FAIL` with the element and the expected vs actual
 * value; the process exits non-zero when any check fails.
 */
import { withPage } from "./lib/browser.mjs";

const BASE = process.env.BASE || "http://localhost:3000";
const EMAIL = process.env.ADMIN_EMAIL || process.env.DEMO_ADMIN || "teacher@dros-math.com";
const PASS = process.env.ADMIN_PASSWORD || process.env.DEMO_USER_PASSWORD || "";

let fail = 0;
const results = [];

/* Stage selection: ONLY=P3,P4 runs just those groups (the suite takes longer
   than one shell call on a full build). Unset = run everything. */
const ONLY = (process.env.ONLY || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const want = (id) => ONLY.length === 0 || ONLY.some((o) => id === o || id.startsWith(o));
function check(id, name, ok, detail) {
  /* A staged run reports only the groups it was asked for. */
  if (ONLY.length && !want(id)) return;
  results.push({ id, name, ok, detail });
  console.log(`${ok ? "ok  " : "FAIL"} ${id} ${name}${detail ? " — " + detail : ""}`);
  if (!ok) fail += 1;
}

/* ── The reference wording, in the reference order (the screens we ship) ── */
const SIDEBAR = [
  "الصفحة الرئيسية",
  "آخر تحديثات المنصة",
  "الاحصائيات",
  "انشاء اكواد",
  "جدول الأكواد",
  "اضافة و تعديل الكوبونات",
  "الدفع اليدوي",
  "الغاء الإشتراك",
  "جداول الإشتراكات",
  "جداول الفواتير",
  "طلبات شحن الرصيد",
  "جدول الطلبات",
  "اضافة وتعديل الأقسام",
  "جدول الاقسام",
  "اضافة وتعديل الكورسات",
  "اضافه وتعديل فئات الكورسات",
  "اضافة و تعديل المجموعات",
  "تعديل مجموعات الكورس",
  "نقل مجموعات الكورس",
  "اضافة وتعديل الفيديوهات",
  "جدول الفيديوهات",
  "احصائيات الفيديوهات",
  "اضافة وتعديل المذكرات",
  "جدول الكورسات",
  "اضافة وتعديل الامتحانات",
  "اضافة وتعديل مجاميع الأسئلة",
  "جدول مجموعات الاسئلة",
  "اضافة وتعديل الأسئلة",
  "اضافة اكثر من سؤال",
  "جدول الامتحانات",
  "جدول الاسئلة",
  "احصائيات الامتحانات",
  "جدول نتائج الامتحانات",
  "جدول نتائج الواجبات",
  "مراجعة تسجيلات الدخول",
  "اضافة طالب",
  "اضافه وتعديل مسؤول",
  "جدول المستخدمين",
  "ملف المستخدم",
  "احصائيات المستخدمين",
  "رسائل SMS",
  "اضافة و تعديل مجموعات المنتدى",
  "جدول مجموعات المتدى",
  "مواضيع الأدمن المنشوره",
  "مواضيع اللي حذفها الأدمن",
  "مواضيع اللي قبلها الأدمن",
  "تعليقات الأدمن المنشوره",
  "اشعارات مواضيع المنتدى",
  "مواضيع المنتدى الغير مقبوله",
  "احصائيات مشرفين المنتدى",
  "بحث الطلاب المتقدم",
  "مواعيد تصحيح المقالي",
  "مراجعة الاسئلة المقالي",
  "تعديل المحاضرات مسبقة الدفع",
  "مراجعة تسجيلات الخروج",
  "اضافة و تعديل السناتر",
  "اضافة و تعديل مجموعات السنتر",
  "جدول مستخدمين السنتر",
  "اضافة طالب بكارت سنتر",
  "استبدال كود السنتر",
  "جدول احصائيات المشتركين",
];

/* Every screen, by its deep-link id. */
const SCREENS = [
  "home", "updates", "statistics",
  "create_codes", "codes_table", "coupons_manage", "manual_payment", "cancel_subscription",
  "subscriptions_table", "invoices_table", "payment_requests", "orders_table",
  "sections_manage", "stages_table", "courses_manage",
  "course_categories_manage", "course_sections_manage", "course_sections_edit", "course_sections_move", "videos_manage", "videos_table", "video_stats", "booklets_manage", "courses_table",
  "exams_manage", "exam_groups_table", "exam_groups_list", "questions_manage", "bulk_questions_add",
  "exams_table", "questions_table", "exam_stats", "exam_results_table", "assignment_results",
  "login_sessions", "add_student", "manage_admin", "users_table", "user_profile", "users_stats",
  "sms_messages", "community_groups", "community_groups_table",
  "forum_admin_published", "forum_admin_deleted", "forum_admin_approved",
  "forum_admin_comments", "forum_post_notifications",
  "forum_pending_topics", "moderator_stats",
  "users_advanced", "essay_review_daily_target", "essay_questions_review", "prepaid_lessons", "logout_review",
  "centers_manage", "center_groups_manage", "center_users",
  "center_add_student", "center_replace_code", "center_subscribers_stats",
];

/* Reference column headers we can assert today (screens where the reference
   bundle names the columns and we ship the same table). */
const COLUMNS = {
  users_table: ["المستخدم", "الرتبة", "الحالة", "المحفظة", "إجراءات المحفظة"],
  codes_table: ["الكود", "النوع", "الاستخدام", "الحالة"],
  invoices_table: ["رقم الفاتورة", "المستخدم", "الإجمالي", "تاريخ الإصدار"],
  subscriptions_table: ["المستخدم", "الكورس", "الحالة", "ينتهي"],
  center_users: ["الطالب", "السنتر", "المجموعة", "الكود", "الاشتراك"],
  center_subscribers_stats: ["السنتر", "الطلاب", "اشتراكات نشطة", "الإيراد المحصّل"],
  courses_table: ["عنوان المقرر", "الصف والمادة", "السعر", "حالة النشر"],
  video_stats: ["الفيديو", "الكورس", "الدرس", "المدة", "مشاهدون", "نسبة الإكمال"],
  exam_stats: ["الامتحان", "الكورس", "المحاولات", "نسبة النجاح", "متوسط الدرجة"],
  assignment_results: ["الواجب", "الطالب", "الدرجة", "الحالة", "تاريخ التسليم"],
};

/* Reference field labels on the create/edit forms we ship. */
const FIELDS = {
  centers_manage: ["اسم السنتر", "التليفون", "العنوان", "المسؤول"],
  center_groups_manage: ["السنتر", "اسم المجموعة", "الصف", "المدرس"],
  center_add_student: ["السنتر", "المجموعة", "اسم الطالب", "التليفون", "كود الكارت"],
  courses_manage: ["عنوان المقرر", "سعر الكورس"],
};

const DESTRUCTIVE = /حذف|تعطيل|إزالة|الغاء|إلغاء|تصفير|حظر/;

await withPage(async (page) => {
  const consoleErrors = [];
  page.on("pageerror", (e) => consoleErrors.push(String(e).slice(0, 160)));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const text = m.text();
    /* HMR websockets and favicon noise are not page errors. */
    if (/webpack-hmr|WebSocket|favicon|Download the React DevTools/.test(text)) return;
    consoleErrors.push(text.slice(0, 160));
  });

  /* ── sign in ── */
  await page.goto(BASE + "/login", { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.type('input[type="email"], input[autocomplete="username"]', EMAIL);
  await page.type('input[type="password"]', PASS);
  await Promise.all([
    page.waitForNavigation({ waitUntil: "networkidle2", timeout: 60000 }).catch(() => {}),
    page.click('button[type="submit"]'),
  ]);
  const signedIn = await page.evaluate(() => location.pathname.startsWith("/admin") || location.pathname === "/dashboard");
  check("P0", "admin session", signedIn, `landed on ${await page.evaluate(() => location.pathname)}`);
  if (!signedIn) return;

  /* ── P1 labels + order ── */
  await page.goto(BASE + "/admin?s=home", { waitUntil: "networkidle2" });
  const sidebar = await page.evaluate(() => {
    /* One <aside> per layout (desktop rail + phone drawer) — measure the visible one. */
    const rail = [...document.querySelectorAll("aside")].find((a) => a.offsetParent !== null);
    if (!rail) return [];
    return [...rail.querySelectorAll("[aria-current], button")]
      .map((el) => (el.textContent || "").replace(/\s+/g, " ").trim())
      .filter((t) => t.length > 0 && t.length < 60);
  });
  const missing = SIDEBAR.filter((label) => !sidebar.some((s) => s.startsWith(label)));
  check("P1a", "every reference label is in the sidebar", missing.length === 0, missing.length ? `missing: ${missing.slice(0, 5).join(" · ")}` : `${SIDEBAR.length} labels`);
  const order = sidebar.filter((s) => SIDEBAR.some((label) => s.startsWith(label)));
  const expectedOrder = SIDEBAR.filter((label) => order.some((s) => s.startsWith(label)));
  const orderOk = order.length === expectedOrder.length && order.every((s, i) => s.startsWith(expectedOrder[i]));
  check("P1b", "sidebar follows the reference order", orderOk, orderOk ? `${order.length} items in order` : `first mismatch at ${order.findIndex((s, i) => !s.startsWith(expectedOrder[i])) + 1}`);

  /* ── P2 every screen renders ── */
  const bad = [];
  if (!want("P2")) { /* skipped by ONLY */ } else {
  for (const id of SCREENS) {
    consoleErrors.length = 0;
    const res = await page.goto(`${BASE}/admin?s=${id}`, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForSelector("main", { timeout: 20000 }).catch(() => {});
    await new Promise((r) => setTimeout(r, 250));
    const state = await page.evaluate(() => ({
      hasMain: Boolean(document.querySelector("main")),
      body: document.body.innerText.length,
      notFound: /404|غير موجودة/.test(document.body.innerText.slice(0, 400)),
    }));
    const ok = res && res.status() === 200 && state.hasMain && state.body > 200 && !state.notFound && consoleErrors.length === 0;
    if (!ok) bad.push(`${id} (${res?.status()}, main:${state.hasMain}, err:${consoleErrors[0] ?? "none"})`);
  }
  check("P2", "every admin screen renders with no console error", bad.length === 0, bad.length ? bad.slice(0, 6).join(" | ") : `${SCREENS.length} screens`);
  }

  /* ── P3 table columns ── */
  if (want("P3")) for (const [id, cols] of Object.entries(COLUMNS)) {
    await page.goto(`${BASE}/admin?s=${id}`, { waitUntil: "networkidle2" });
    const headers = await page.evaluate(() => [...document.querySelectorAll("main thead th")].map((th) => th.innerText.replace(/\s+/g, " ").trim()));
    const absent = cols.filter((c) => !headers.some((h) => h.includes(c)));
    check(`P3:${id}`, "reference columns present", absent.length === 0, absent.length ? `missing: ${absent.join(" · ")}` : `${cols.length} columns`);
  }

  /* ── P4 form field labels ── */
  if (want("P4")) for (const [id, labels] of Object.entries(FIELDS)) {
    await page.goto(`${BASE}/admin?s=${id}`, { waitUntil: "networkidle2" });
    const text = await page.evaluate(() => (document.querySelector("main form")?.innerText ?? "").replace(/\s+/g, " "));
    const absent = labels.filter((l) => !text.includes(l));
    check(`P4:${id}`, "reference field labels present", absent.length === 0, absent.length ? `missing: ${absent.join(" · ")}` : `${labels.length} labels`);
  }

  /* ── P5 no dead buttons (destructive controls are reported, not clicked) ──
     A control counts as live when clicking it does one of: fires a request,
     navigates, changes the DOM, produces a download blob, or (for a submit
     inside a form with empty required fields) is blocked by the browser's own
     validation — that is the form working, not a dead button. Every click runs
     on a fresh page so a modal from the previous click cannot swallow it. */
  const dead = [];
  const skipped = [];
  let validationBlocked = 0;
  for (const id of want("P5") ? ["home", "centers_manage", "center_users", "users_table", "create_codes", "forum_admin_published", "forum_post_notifications"] : []) {
    await page.goto(`${BASE}/admin?s=${id}`, { waitUntil: "networkidle2" });
    const buttons = await page.evaluate(() =>
      [...document.querySelectorAll("main button")]
        .map((b, i) => ({ i, text: (b.innerText || b.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim(), disabled: b.disabled }))
        .filter((b) => b.text && !b.disabled)
        .slice(0, 8)
    );
    for (const btn of buttons) {
      if (DESTRUCTIVE.test(btn.text)) { skipped.push(`${id}:${btn.text}`); continue; }
      await page.goto(`${BASE}/admin?s=${id}`, { waitUntil: "networkidle2" });
      const formState = await page.evaluate((i) => {
        const b = document.querySelectorAll("main button")[i];
        if (!b) return { missing: true };
        return { missing: false, submit: b.type === "submit", formInvalid: b.form ? !b.form.checkValidity() : false };
      }, btn.i);
      if (formState.missing) continue;
      if (formState.submit && formState.formInvalid) { validationBlocked += 1; continue; }
      await page.evaluate(() => {
        window.__blobSize = 0;
        const orig = URL.createObjectURL;
        URL.createObjectURL = function (blob) { window.__blobSize = (blob && blob.size) || 1; return orig.call(URL, blob); };
      });
      const before = await page.evaluate(() => document.body.innerHTML.length);
      let request = false;
      const onReq = () => { request = true; };
      page.on("request", onReq);
      await page.evaluate((i) => { const b = document.querySelectorAll("main button")[i]; if (b) b.click(); }, btn.i).catch(() => {});
      await new Promise((r) => setTimeout(r, 400));
      page.off("request", onReq);
      const after = await page.evaluate(() => ({
        len: document.body.innerHTML.length,
        url: location.href,
        blob: window.__blobSize || 0,
      }));
      const effect = request || after.blob > 0 || after.len !== before || after.url !== `${BASE}/admin?s=${id}`;
      if (!effect) dead.push(`${id} → «${btn.text}»`);
    }
  }
  check(
    "P5",
    "every non-destructive button has an effect",
    dead.length === 0,
    dead.length
      ? dead.slice(0, 6).join(" | ")
      : `all clicked; ${validationBlocked} submit(s) held by required-field validation; skipped destructive: ${skipped.length}`
  );

  /* ── P6 measured style against the reference tokens ──
     reference/tokens.json: page #f3f4f6, card surface #fff, radius 1rem,
     card shadow -5px 5px 20px rgba(0,0,0,.4), primary CTA #7C3AED. */
  if (want("P6")) {
  await page.goto(`${BASE}/admin?s=centers_manage`, { waitUntil: "networkidle2" });
  const style = await page.evaluate(() => {
    const pageEl = document.querySelector(".admin-skin") || document.body;
    const card = document.querySelector("main .shadow-card");
    const btn = document.querySelector("main button.bg-brand");
    const cs = (el) => (el ? getComputedStyle(el) : null);
    const c = cs(card), b = cs(btn), pg = cs(pageEl);
    return {
      pageBg: pg?.backgroundColor ?? null,
      cardBg: c?.backgroundColor ?? null,
      cardRadius: c?.borderTopLeftRadius ?? null,
      cardShadow: c?.boxShadow ?? null,
      btnBg: b?.backgroundColor ?? null,
    };
  });
  check("P6a", "page background is #f3f4f6", /243,\s*244,\s*246/.test(style.pageBg ?? ""), `actual ${style.pageBg}`);
  check("P6b", "card surface is #fff", /255,\s*255,\s*255/.test(style.cardBg ?? ""), `actual ${style.cardBg}`);
  check("P6c", "card radius is 1rem (16px)", style.cardRadius === "16px", `actual ${style.cardRadius}`);
  check(
    "P6d",
    "card shadow is -5px 5px 20px rgba(0,0,0,.4)",
    /rgba\(0,\s*0,\s*0,\s*0\.4\)/.test(style.cardShadow ?? "") && /-5px 5px 20px/.test(style.cardShadow ?? ""),
    `actual ${style.cardShadow}`
  );
  check("P6e", "primary button is violet #7C3AED", /124,\s*58,\s*237/.test(style.btnBg ?? ""), `actual ${style.btnBg}`);
  }

  /* ── P7 underline fields ── */
  await page.goto(`${BASE}/admin?s=centers_manage`, { waitUntil: "networkidle2" });
  const fields = await page.evaluate(() => {
    const inputs = [...document.querySelectorAll("main form input:not([type=checkbox]):not([type=radio])")].slice(0, 6);
    return inputs.map((i) => {
      const s = getComputedStyle(i);
      return { top: s.borderTopWidth, bottom: s.borderBottomWidth, left: s.borderLeftWidth, right: s.borderRightWidth, radius: s.borderTopLeftRadius };
    });
  });
  const boxed = fields.filter((f) => f.top !== "0px" || f.left !== "0px" || f.right !== "0px");
  check("P7", "form fields are underline only", fields.length > 0 && boxed.length === 0, boxed.length ? `${boxed.length} boxed field(s)` : `${fields.length} fields, bottom border only`);

  /* ── P8 1440 + 390, no horizontal overflow ── */
  for (const width of want("P8") ? [1440, 390] : []) {
    await page.setViewport({ width, height: width === 390 ? 844 : 900, deviceScaleFactor: 1 });
    const over = [];
    for (const id of SCREENS) {
      await page.goto(`${BASE}/admin?s=${id}`, { waitUntil: "networkidle2" });
      await page.waitForSelector("main", { timeout: 20000 }).catch(() => {});
      await new Promise((r) => setTimeout(r, 250));
      const m = await page.evaluate(() => {
        const vw = document.documentElement.clientWidth;
        const bad = [...document.querySelectorAll("main *")]
          .filter((el) => {
            const r = el.getBoundingClientRect();
            return r.width > 0 && r.height > 0 && (r.right > vw + 1 || r.left < -1);
          })
          .slice(0, 3)
          .map((el) => `${el.tagName.toLowerCase()}.${(el.className || "").toString().trim().split(/\s+/).slice(0, 2).join(".")}`);
        return { scroll: document.documentElement.scrollWidth, client: vw, bad };
      });
      if (m.scroll > m.client + 1 || m.bad.length > 0) {
        over.push(`${id} scroll ${m.scroll}>${m.client}${m.bad.length ? " · " + m.bad.join(" | ") : ""}`);
      }
    }
    check(`P8@${width}`, "no horizontal overflow", over.length === 0, over.length ? over.slice(0, 5).join(" | ") : `${SCREENS.length} screens`);
  }
});

/* A run that checked nothing is not a pass: an unset BASE, a wrong ONLY or a
   sign-in that never landed used to print "parity verification passed" with no
   lines above it. */
if (results.length === 0) {
  console.log("\nparity verification FAILED: 0 checks ran");
  process.exit(1);
}
console.log(`\n${fail === 0 ? `parity verification passed (${results.length} checks)` : `parity verification FAILED (${fail} of ${results.length})`}`);
process.exit(fail === 0 ? 0 : 1);
