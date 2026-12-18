/** G9 — two concurrent enrollments can never overdraw the wallet. */
const BASE = process.env.BASE || "http://localhost:3000";
const login = async (email, password) => {
  const r = await fetch(BASE + "/api/v1/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
  return (r.headers.getSetCookie?.() || []).find((c) => c.startsWith("dros_session="))?.split(";")[0];
};
const cookie = await login(process.env.DEMO_STUDENT || "student@dros-math.com", process.env.DEMO_USER_PASSWORD);
const courses = (await (await fetch(BASE + "/api/v1/courses")).json()).data.courses;
const me = await (await fetch(BASE + "/api/v1/auth/me", { headers: { cookie } })).json();
const before = me.data.walletBalanceCents;
const [a, b] = await Promise.all(courses.slice(0, 2).map((c) =>
  fetch(`${BASE}/api/v1/courses/${c.slug}/enroll`, { method: "POST", headers: { "content-type": "application/json", cookie }, body: JSON.stringify({}) })));
const after = (await (await fetch(BASE + "/api/v1/auth/me", { headers: { cookie } })).json()).data.walletBalanceCents;
const statuses = [a.status, b.status];
console.log("statuses:", statuses.join(","), "| balance:", before, "->", after);
const noNegative = after >= 0;
const notBothCharged = !(statuses.every((s) => s === 201) && before - after > Math.max(...courses.slice(0, 2).map((c) => c.priceCents)) + 1);
console.log(noNegative ? "ok   balance never negative" : "FAIL balance went negative");
console.log(notBothCharged ? "ok   no double charge" : "FAIL both charged");
console.log(noNegative && notBothCharged ? "double charge verification passed" : "double charge verification failed");
process.exit(noNegative && notBothCharged ? 0 : 1);
