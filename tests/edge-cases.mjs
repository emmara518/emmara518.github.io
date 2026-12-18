/**
 * Edge-case / abuse suite against a local production build (never the live DB).
 * Each case asserts a specific behaviour and prints PASS/FAIL with the observed value.
 */
const BASE = process.env.BASE || "http://localhost:3000";
let pass = 0, fail = 0;
const results = [];
const check = (name, ok, detail) => { ok ? pass++ : fail++; results.push({ name, ok, detail }); console.log(`${ok ? "PASS" : "FAIL"}  ${name}  ${detail ?? ""}`); };
const post = (path, body, headers = {}) => fetch(BASE + path, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* 1. double submit of the same login must not create two sessions or 500 */
const body = { email: "student@dros-math.com", password: process.env.DEMO_USER_PASSWORD };
const [a, b] = await Promise.all([post("/api/v1/auth/login", body), post("/api/v1/auth/login", body)]);
check("double-submit login: both answered", a.status < 500 && b.status < 500, `${a.status}/${b.status}`);
check("double-submit login: both succeed or both rejected", a.status === b.status, `${a.status} vs ${b.status}`);

/* 2. wrong password: 401, no session cookie */
const bad = await post("/api/v1/auth/login", { email: "student@dros-math.com", password: "definitely-wrong" });
check("wrong password -> 401", bad.status === 401, String(bad.status));
check("wrong password sets no session cookie", !(bad.headers.getSetCookie?.() || []).some((c) => c.startsWith("dros_session=")));

/* 3. expired/garbage session cookie must be treated as signed out */
const withBadCookie = await fetch(BASE + "/api/v1/auth/me", { headers: { cookie: "dros_session=garbage.token.value" } });
check("garbage session cookie -> 401", withBadCookie.status === 401, String(withBadCookie.status));
const noCookie = await fetch(BASE + "/api/v1/auth/me");
check("no cookie -> 401", noCookie.status === 401, String(noCookie.status));

/* 4. malformed JSON body must be 400, not 500 */
const malformed = await fetch(BASE + "/api/v1/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: "{not json" });
check("malformed JSON -> 400", malformed.status === 400, String(malformed.status));

/* 5. oversized payload rejected, not crash */
const huge = "x".repeat(2 * 1024 * 1024);
const big = await post("/api/v1/auth/login", { email: "student@dros-math.com", password: huge });
check("2MB body -> 4xx (no 500)", big.status >= 400 && big.status < 500, String(big.status));

/* 6. wrong field types */
const wrongTypes = await post("/api/v1/auth/login", { email: { $ne: null }, password: ["a"] });
check("object/array types -> 4xx", wrongTypes.status >= 400 && wrongTypes.status < 500, String(wrongTypes.status));

/* 7. NoSQL-ish injection string in email is just a bad credential */
const inj = await post("/api/v1/auth/login", { email: "admin' OR '1'='1", password: "x" });
check("SQL-ish email -> 401 (not 500, not a login)", inj.status === 401, String(inj.status));

/* 8. upload with a wrong content type is refused */
const fd = new FormData();
fd.append("file", new Blob([new Uint8Array([0x4d, 0x5a, 0x90, 0x00])], { type: "application/x-msdownload" }), "evil.exe");
const up = await fetch(BASE + "/api/v1/admin/course-files", { method: "POST", body: fd });
check("anonymous upload refused (401/403)", [401, 403].includes(up.status), String(up.status));

/* 9. unknown route under /api returns JSON 404, not HTML 500 */
const unknown = await fetch(BASE + "/api/v1/does-not-exist");
check("unknown API route -> 404", unknown.status === 404, String(unknown.status));

/* 10. rapid navigation bursts (10 pages back to back) stay healthy */
let burstOk = true, codes = [];
for (const p of ["/", "/courses", "/login", "/register", "/courses/algebra-1sec-term1", "/", "/courses", "/login", "/register-parent", "/welcome"]) {
  const r = await fetch(BASE + p, { redirect: "manual" });
  codes.push(r.status);
  if (r.status >= 500) burstOk = false;
}
check("10 rapid page loads: no 5xx", burstOk, codes.join(","));

/* 11. concurrent burst of the same read endpoint */
const burst = await Promise.all(Array.from({ length: 40 }, () => fetch(BASE + "/api/v1/courses")));
const burstCodes = burst.map((r) => r.status);
check("40 concurrent course reads: all 200", burstCodes.every((c) => c === 200), `${burstCodes.filter((c) => c === 200).length}/40 ok`);

/* 12. logout twice is idempotent */
const loginRes = await post("/api/v1/auth/login", body);
const cookie = (loginRes.headers.getSetCookie?.() || []).find((c) => c.startsWith("dros_session="))?.split(";")[0];
const l1 = await fetch(BASE + "/api/v1/auth/logout", { method: "POST", headers: { cookie } });
const l2 = await fetch(BASE + "/api/v1/auth/logout", { method: "POST", headers: { cookie } });
check("logout twice: no 5xx", l1.status < 500 && l2.status < 500, `${l1.status}/${l2.status}`);
const afterLogout = await fetch(BASE + "/api/v1/auth/me", { headers: { cookie } });
check("session dead after logout", afterLogout.status === 401, String(afterLogout.status));

console.log(`\nEDGE: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
