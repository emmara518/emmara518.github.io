/**
 * G13 — a parent account cannot be opened from a guardian mobile number alone.
 *
 * The link needs the six-digit invite code that only the student can see. Every
 * failure answers the same 403 INVALID_INVITE, and five attempts an hour per IP
 * get 429.
 */
const BASE = process.env.BASE || "http://localhost:3000";
let fail = 0;
const check = (name, ok, detail) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? " — " + detail : ""}`);
  if (!ok) fail++;
};
const cookieOf = (res) =>
  (res.headers.getSetCookie?.() || []).find((c) => c.startsWith("dros_session="))?.split(";")[0];
const post = (path, body, cookie) =>
  fetch(BASE + path, {
    method: "POST",
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
    body: JSON.stringify(body),
  });

const stamp = Date.now().toString().slice(-6);
const guardianPhone = `010${stamp}77`;   // 11 digits: 010 + 6 + 2
const studentEmail = `invite.student.${stamp}@dros-test.com`;
const parentPassword = "ParentProbe!2026";

/* a fresh student with a guardian number nobody has claimed */
const reg = await post("/api/v1/auth/register", {
  name: "Invite Probe Student",
  email: studentEmail,
  password: "ProbeDros!2026",
  guardianPhone,
});
const studentCookie = cookieOf(reg);
check("a student with a guardian number is created", Boolean(studentCookie), String(reg.status));

const inviteRes = await fetch(BASE + "/api/v1/me/parent-invite", { headers: { cookie: studentCookie } });
const invite = await inviteRes.json().catch(() => ({}));
const code = invite?.data?.code;
check("the student can read their invite code", /^[0-9]{6}$/.test(code ?? ""), code ?? String(inviteRes.status));

const wrongCode = code === "000000" ? "111111" : "000000";
const wrongPhone = guardianPhone.slice(0, 9) + "99";

/* wrong code, right number */
const badCode = await post("/api/v1/auth/register-parent", {
  name: "Parent Probe",
  phone: guardianPhone,
  password: parentPassword,
  inviteCode: wrongCode,
});
const badCodeBody = await badCode.json().catch(() => ({}));
check(
  "right number + wrong code is refused with 403 INVALID_INVITE",
  badCode.status === 403 && badCodeBody?.error?.code === "INVALID_INVITE",
  `${badCode.status} ${badCodeBody?.error?.code ?? ""}`,
);

/* right code, wrong number */
const badPhone = await post("/api/v1/auth/register-parent", {
  name: "Parent Probe",
  phone: wrongPhone,
  password: parentPassword,
  inviteCode: code,
});
const badPhoneBody = await badPhone.json().catch(() => ({}));
check(
  "wrong number + right code is refused with the same 403 INVALID_INVITE",
  badPhone.status === 403 && badPhoneBody?.error?.code === "INVALID_INVITE",
  `${badPhone.status} ${badPhoneBody?.error?.code ?? ""}`,
);

/* both right */
const good = await post("/api/v1/auth/register-parent", {
  name: "Parent Probe",
  phone: guardianPhone,
  password: parentPassword,
  inviteCode: code,
});
const parentCookie = cookieOf(good);
check("right number + right code creates the parent", good.status === 201 && Boolean(parentCookie), String(good.status));

const children = await (await fetch(BASE + "/api/v1/parent/children", { headers: { cookie: parentCookie } })).json();
const linked = children?.data?.children ?? children?.data ?? [];
check(
  "the parent sees exactly the student whose code they used",
  Array.isArray(linked) && linked.length === 1,
  `${Array.isArray(linked) ? linked.length : "?"} children`,
);

/* a child that is not linked stays invisible */
const other = await fetch(BASE + "/api/v1/parent/children/00000000-0000-4000-8000-000000000000", {
  headers: { cookie: parentCookie },
});
check("an unlinked child id is refused", other.status === 403 || other.status === 404, String(other.status));

/* a regenerated code kills the old one */
const regen = await fetch(BASE + "/api/v1/me/parent-invite", { method: "POST", headers: { cookie: studentCookie } });
const newCode = (await regen.json().catch(() => ({})))?.data?.code;
check("regenerating issues a different code", newCode && newCode !== code, `${code} -> ${newCode}`);

const secondPhone = `010${stamp}88`;
const withOld = await post("/api/v1/auth/register-parent", {
  name: "Parent Probe 2",
  phone: secondPhone,
  password: parentPassword,
  inviteCode: code,
});
check("the old code no longer works", withOld.status === 403, String(withOld.status));

/* five attempts an hour, then 429 */
let saw429 = false;
let attempts = 0;
for (let i = 0; i < 6 && !saw429; i++) {
  const r = await post("/api/v1/auth/register-parent", {
    name: "Parent Probe 3",
    phone: guardianPhone,
    password: parentPassword,
    inviteCode: wrongCode,
  });
  attempts++;
  if (r.status === 429) saw429 = true;
}
check("the hourly attempt limit kicks in with 429", saw429, `after ${attempts} more attempts`);

console.log(fail === 0 ? "parent invite verification passed" : `parent invite verification failed (${fail})`);
process.exit(fail === 0 ? 0 : 1);
