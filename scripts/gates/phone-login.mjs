/**
 * G31 — a mobile number signs in whichever role owns it.
 *
 * The login route only looked up phones for role = parent, so a student
 * registered with a mobile number could not sign in with it at all (401 with the
 * right password). This checks the cases that matter: a student by phone, a
 * guardian by phone, a wrong password refused, email unaffected.
 */
const BASE = process.env.BASE || "http://localhost:3000";
const PASS = process.env.DEMO_USER_PASSWORD || "DemoDros!2026";
let fail = 0;
const check = (name, ok, detail) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? " — " + detail : ""}`);
  if (!ok) fail++;
};

async function login(identifier, password) {
  const res = await fetch(`${BASE}/api/v1/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: identifier, password }),
  });
  const body = await res.json().catch(() => null);
  return { status: res.status, role: body?.data?.user?.role ?? null, code: body?.error?.code ?? null };
}

const student = await login("01012345678", PASS);
check("a student signs in with their mobile number", student.status === 200 && student.role === "student", JSON.stringify(student));

const parent = await login("01098765432", PASS);
check("a guardian still signs in with their mobile number", parent.status === 200 && parent.role === "parent", JSON.stringify(parent));

const wrong = await login("01012345678", "not-the-password");
check("a wrong password on a mobile number is still refused", wrong.status === 401, JSON.stringify(wrong));

const byEmail = await login("student@dros-math.com", PASS);
check("signing in by email is unaffected", byEmail.status === 200, JSON.stringify(byEmail));

const unknown = await login("01000000000", PASS);
check("an unknown mobile number is refused", unknown.status === 401, JSON.stringify(unknown));

console.log(fail === 0 ? "phone login verification passed" : `phone login verification failed (${fail})`);
process.exit(fail === 0 ? 0 : 1);
