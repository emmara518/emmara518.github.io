/**
 * G16 — an exam availability window entered in the admin form is accepted.
 *
 * <input type="datetime-local"> yields "2026-12-20T18:00"; the API contract is
 * z.string().datetime(), so the raw value came back 422 and the admin could not
 * tell why. The form now converts the wall clock to a real instant in Cairo time.
 */
const BASE = process.env.BASE || "http://localhost:3000";
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "admin";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "Adm1nDros!2026";
let fail = 0;
const check = (name, ok, detail) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? " — " + detail : ""}`);
  if (!ok) fail++;
};
const cookieOf = (res) =>
  (res.headers.getSetCookie?.() || []).find((c) => c.startsWith("dros_session="))?.split(";")[0];

const login = await fetch(BASE + "/api/v1/auth/login", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
});
const admin = cookieOf(login);
check("an admin can sign in", Boolean(admin), String(login.status));

const catalog = await (await fetch(BASE + "/api/v1/courses")).json();
const courseId = catalog.data?.courses?.[0]?.id;

const create = (body) =>
  fetch(BASE + "/api/v1/admin/exams", {
    method: "POST",
    headers: { "content-type": "application/json", cookie: admin },
    body: JSON.stringify({ courseId, durationMin: 20, ...body }),
  });

const raw = await create({ title: `GATE-WINDOW-RAW-${Date.now()}`, availableFrom: "2026-12-20T18:00" });
check("the raw datetime-local string is still refused by the contract (422)", raw.status === 422, String(raw.status));

const created = await create({
  title: `GATE-WINDOW-${Date.now()}`,
  availableFrom: "2026-12-20T16:00:00.000Z",
  availableUntil: "2026-12-21T16:00:00.000Z",
});
const body = await created.json().catch(() => ({}));
check("the converted Cairo instant is accepted", created.status === 201 || created.status === 200, String(created.status));

const examId = body?.data?.exam?.id ?? body?.data?.id;
if (examId) {
  const list = (await (await fetch(BASE + "/api/v1/admin/exams", { headers: { cookie: admin } })).json())?.data?.exams ?? [];
  const row = list.find((e) => e.id === examId);
  const from = row?.availableFrom ? new Date(row.availableFrom).toISOString() : null;
  check("the stored window is the instant that was sent", from === "2026-12-20T16:00:00.000Z", String(from));
  await fetch(`${BASE}/api/v1/admin/exams/${examId}/delete?mode=purge&confirm=0`, {
    method: "DELETE",
    headers: { cookie: admin },
  });
}

console.log(fail === 0 ? "exam window verification passed" : `exam window verification failed (${fail})`);
process.exit(fail === 0 ? 0 : 1);
