/**
 * Unit tests for the pure helpers that carry security or money meaning.
 * Run: node --experimental-strip-types tests/unit.mjs
 */
import { safeNext } from "../src/lib/safe-next.ts";
import { can, isAdminRole, permissionsFor, ROLES } from "../src/lib/rbac.ts";
import { formatEGP, formatDuration, formatDate, hueFromId } from "../src/lib/format.ts";

let pass = 0, fail = 0;
const eq = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  ok ? pass++ : fail++;
  if (!ok) console.log(`FAIL ${name}: got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
};
const ok = (name, cond) => { cond ? pass++ : (fail++, console.log(`FAIL ${name}`)); };

/* safeNext — open-redirect guard */
eq("safeNext(null)", safeNext(null), null);
eq("safeNext('')", safeNext(""), null);
eq("safeNext external", safeNext("https://evil.com/x"), null);
eq("safeNext protocol-relative", safeNext("//evil.com"), null);
eq("safeNext backslash trick", safeNext("/\\evil.com"), null);
eq("safeNext javascript scheme", safeNext("javascript:alert(1)"), null);
eq("safeNext /javascript:", safeNext("/javascript:alert(1)"), null);
eq("safeNext data scheme", safeNext("/data:text/html,<script>"), null);
eq("safeNext whitespace", safeNext("/ dash"), null);
eq("safeNext tab", safeNext("/\tdash"), null);
eq("safeNext plain internal", safeNext("/dashboard"), "/dashboard");
eq("safeNext internal with query", safeNext("/dashboard/courses?x=1"), "/dashboard/courses?x=1");
eq("safeNext internal nested", safeNext("/parent/children/abc/report"), "/parent/children/abc/report");

/* rbac — role/permission matrix */
ok("ROLES has 5 roles", ROLES.length === 5);
ok("admin is admin role", isAdminRole("admin"));
ok("teacher is admin role", isAdminRole("teacher"));
ok("student is not admin", !isAdminRole("student"));
ok("parent is not admin", !isAdminRole("parent"));
const adminPerms = permissionsFor("admin");
const studentPerms = permissionsFor("student");
ok("admin has more permissions than student", adminPerms.length > studentPerms.length);
ok("student cannot manage users", !studentPerms.includes("users:manage"));
ok("admin can manage users", adminPerms.includes("users:manage"));
eq("can(student, users:manage)", can("student", "users:manage"), false);
eq("can(admin, users:manage)", can("admin", "users:manage"), true);
eq("can(parent, admin:write)", can("parent", "admin:write"), false);
eq("can(teacher, users:manage)", can("teacher", "users:manage"), false);
for (const role of ROLES) {
  for (const perm of permissionsFor(role)) ok(`can(${role}, ${perm})`, can(role, perm) === true);
}

/* format — money and time display */
console.log("format samples:", {
  egp: [formatEGP(0), formatEGP(1250), formatEGP(19999)],
  dur: [formatDuration(0), formatDuration(61), formatDuration(3661)],
  date: formatDate("2026-12-18T10:00:00Z"),
  hue: [hueFromId("abc"), hueFromId("abc"), hueFromId("xyz")],
});
ok("formatEGP(1250) shows 12.5", /12[.,]5/.test(formatEGP(1250)));
ok("formatEGP(0) shows 0", /(^|\D)0/.test(formatEGP(0)));
ok("formatDuration(61) shows 1 minute", /1/.test(formatDuration(61)));
ok("hueFromId stable", hueFromId("abc") === hueFromId("abc"));
ok("hueFromId in range", hueFromId("abc") >= 0 && hueFromId("abc") <= 360);

console.log(`\nUNIT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
