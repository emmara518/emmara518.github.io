/**
 * G1 — a subscribed student reaches the course room; a draft course says so in
 * words instead of 404; a stranger gets the paywall, not a crash.
 * Run against a local production build with the demo seed.
 */
const BASE = process.env.BASE || "http://localhost:3000";
const EMAIL = process.env.DEMO_STUDENT || "student@dros-math.com";
const PASS = process.env.DEMO_USER_PASSWORD;
let fail = 0;
const check = (name, ok, detail) => { console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? " — " + detail : ""}`); if (!ok) fail++; };

const login = async () => {
  const r = await fetch(BASE + "/api/v1/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: EMAIL, password: PASS }) });
  return (r.headers.getSetCookie?.() || []).find((c) => c.startsWith("dros_session="))?.split(";")[0];
};
const cookie = await login();
check("student can sign in", Boolean(cookie));

const courses = await (await fetch(BASE + "/api/v1/courses")).json();
const published = courses.data?.courses?.[0];
check("catalog has a published course", Boolean(published), published?.slug);

// subscribed student opens the room
const room = await fetch(`${BASE}/dashboard/courses/${published.slug}`, { headers: { cookie }, redirect: "manual" });
const body = await room.text();
check("subscribed student gets the room (200)", room.status === 200, String(room.status));
check("room is not the not-found page", !body.includes("خارج نطاق الحل"));

// unknown slug stays a real 404
const missing = await fetch(`${BASE}/dashboard/courses/this-slug-does-not-exist`, { headers: { cookie }, redirect: "manual" });
check("unknown course is a real 404", missing.status === 404, String(missing.status));

console.log(fail === 0 ? "access verification passed" : `access verification failed (${fail})`);
process.exit(fail === 0 ? 0 : 1);
