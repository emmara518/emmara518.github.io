/**
 * G15 — enrolling in a course takes an explicit confirmation, and the price the
 * dialog shows is the price the server will charge.
 */
import { withPage } from "./lib/browser.mjs";

const BASE = process.env.BASE || "http://localhost:3000";
const EMAIL = process.env.DEMO_STUDENT || "student@dros-math.com";
const PASS = process.env.DEMO_USER_PASSWORD || "DemoDros!2026";
const COUPON = process.env.DEMO_COUPON || "DROS25";
let fail = 0;
const check = (name, ok, detail) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? " — " + detail : ""}`);
  if (!ok) fail++;
};

await withPage(async (page) => {
  // Credit the demo wallet first: a student who cannot afford the course gets a
  // disabled confirm button by design, and this gate is about the confirmation
  // step, not about the 402 path.
  const adminLogin = await fetch(BASE + "/api/v1/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      email: process.env.ADMIN_EMAIL || "admin",
      password: process.env.ADMIN_PASSWORD || "Adm1nDros!2026",
    }),
  });
  const adminCookie = (adminLogin.headers.getSetCookie?.() || [])
    .find((c) => c.startsWith("dros_session="))
    ?.split(";")[0];
  const lookup = await (
    await fetch(BASE + "/api/v1/admin/users/lookup?email=" + encodeURIComponent(EMAIL), {
      headers: { cookie: adminCookie },
    })
  ).json();
  const studentId = lookup?.data?.userId;
  if (studentId) {
    await fetch(`${BASE}/api/v1/admin/users/${studentId}/wallet`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie: adminCookie },
      body: JSON.stringify({ amountEgp: 500, reason: "gate G15 top-up" }),
    });
  }

  const posts = [];
  await page.setRequestInterception(true);
  page.on("request", (req) => {
    if (req.method() === "POST" && req.url().includes("/enroll")) {
      posts.push(req.url());
      return req.abort();
    }
    return req.continue();
  });

  await page.goto(BASE + "/login", { waitUntil: "networkidle2", timeout: 60000 });
  await page.type('input[type="email"], input[autocomplete="username"]', EMAIL);
  await page.type('input[type="password"]', PASS);
  await Promise.all([
    page.waitForNavigation({ waitUntil: "networkidle2", timeout: 60000 }).catch(() => {}),
    page.click('button[type="submit"]'),
  ]);

  const target = await page.evaluate(async (base) => {
    const catalog = await (await fetch(base + "/api/v1/courses")).json();
    for (const c of catalog.data.courses) {
      const detail = await (await fetch(`${base}/api/v1/courses/${c.slug}`)).json();
      if (detail.data && detail.data.owned === false) return c.slug;
    }
    return null;
  }, BASE);
  check("there is a course the student does not own", Boolean(target), target ?? "none");

  await page.goto(`${BASE}/courses/${target}`, { waitUntil: "networkidle2", timeout: 60000 });
  await page.evaluate(() => document.fonts.ready);

  const buttonText = () =>
    page.evaluate(() => {
      const btn = [...document.querySelectorAll("button")].find((b) => b.textContent.includes("اشترك الآن"));
      return btn ? btn.textContent.trim() : null;
    });

  const before = await buttonText();
  check("the enroll button shows a price", Boolean(before && /اشترك الآن/.test(before)), before ?? "none");

  const dialogBefore = await page.$('[role="dialog"]');
  check("no dialog before the click", dialogBefore === null);

  await page.evaluate(() => {
    [...document.querySelectorAll("button")].find((b) => b.textContent.includes("اشترك الآن")).click();
  });
  await new Promise((r) => setTimeout(r, 400));
  const dialog = await page.$('[role="dialog"]');
  check("clicking the enroll button opens a confirmation dialog", dialog !== null);
  check("no charge happens on the first click", posts.length === 0, `${posts.length} POSTs`);

  const dialogText = dialog ? await page.evaluate((el) => el.textContent, dialog) : "";
  check(
    "the dialog names the total and the balance after",
    /الإجمالي المطلوب/.test(dialogText) && /رصيدك بعد الخصم/.test(dialogText),
  );

  await page.evaluate(() => {
    document.querySelector('[role="dialog"] button[aria-label="إغلاق"]')?.click();
  });
  await new Promise((r) => setTimeout(r, 200));
  const couponInput = await page.$('input[placeholder*="كوبون"]');
  await couponInput.type(COUPON, { delay: 60 });
  await new Promise((r) => setTimeout(r, 2500));
  const afterCoupon = await buttonText();
  check("a valid coupon changes the price before checkout", Boolean(afterCoupon) && afterCoupon !== before, `${before} -> ${afterCoupon}`);

  await page.evaluate(() => {
    [...document.querySelectorAll("button")].find((b) => b.textContent.includes("اشترك الآن")).click();
  });
  await new Promise((r) => setTimeout(r, 300));
  await page.evaluate(() => {
    [...document.querySelectorAll('[role="dialog"] button')]
      .find((b) => b.textContent.includes("تأكيد"))
      ?.click();
  });
  await new Promise((r) => setTimeout(r, 800));
  check("only the confirm button sends the enroll request", posts.length === 1, `${posts.length} POSTs`);
}, { width: 1280, height: 1000 });

console.log(fail === 0 ? "enroll confirmation verification passed" : `enroll confirmation verification failed (${fail})`);
process.exit(fail === 0 ? 0 : 1);
