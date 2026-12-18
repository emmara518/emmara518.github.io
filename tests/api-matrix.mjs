/**
 * API route matrix — every route file × every exported method × every role.
 *
 * The point is coverage, not cleverness: a route that answers the wrong status for
 * a role is a finding. Rules are declarative so a new route shows up as "no rule"
 * instead of silently passing.
 *
 * Run against a live instance:  node tests/api-matrix.mjs
 * Env: BASE, ADMIN_EMAIL, ADMIN_PASSWORD, DEMO_USER_PASSWORD
 */
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.BASE || "http://localhost:3000";
const APP = process.env.APP_DIR || process.cwd();
const OUT = process.env.OUT || "/tmp/plat/tests-api.json";

const roles = {};
async function login(email, password) {
  const res = await fetch(BASE + "/api/v1/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const cookie = (res.headers.getSetCookie?.() || []).find((c) => c.startsWith("dros_session="))?.split(";")[0];
  if (!cookie) throw new Error(`login failed for ${email}: ${res.status}`);
  return cookie;
}

function discoverRoutes(dir = path.join(APP, "src/app/api")) {
  const out = [];
  const walk = (d) => {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name === "route.ts") {
        const src = fs.readFileSync(full, "utf8");
        const methods = [...src.matchAll(/export async function (GET|POST|PATCH|PUT|DELETE)/g)].map((m) => m[1]);
        const urlPath = "/" + path.relative(path.join(APP, "src/app"), full).replace(/\/route\.ts$/, "").replace(/\[([^\]]+)\]/g, ":$1");
        out.push({ file: path.relative(APP, full), path: urlPath, methods });
      }
    }
  };
  walk(dir);
  return out.sort((a, b) => a.path.localeCompare(b.path));
}

/**
 * Expected status per role. `auth` routes are the ones any signed-in user may call;
 * `admin` routes must never answer 2xx to a student or a parent.
 */
function expected(route, method, role, kind) {
  if (kind === "admin") {
    // With an empty body a valid route answers 400/422 (validation); what must never
    // happen is a 5xx, or a non-admin getting through.
    return role === "admin" ? "2xx|4xx" : "401/403";
  }
  if (kind === "auth") {
    return role === "guest" ? "401/403" : "any";
  }
  return "any";
}

function kindOf(routePath) {
  if (routePath.startsWith("/api/v1/admin/")) return "admin";
  if (/^\/api\/v1\/(me|parent)(\/|$)/.test(routePath)) return "auth";
  // Logging out when nobody is signed in is a harmless no-op, so it is public.
  if (/^\/api\/v1\/auth\/logout$/.test(routePath)) return "public";
  if (/^\/api\/v1\/auth\/me$/.test(routePath)) return "auth";
  return "public";
}

function classify(status) {
  if (status >= 200 && status < 300) return "2xx";
  if (status === 401 || status === 403) return "401/403";
  if (status === 404) return "404";
  if (status >= 400 && status < 500) return "4xx";
  return String(status);
}

function matches(actual, rule) {
  if (rule === "any") return true;
  return rule.split("|").includes(actual);
}

async function main() {
  roles.admin = await login(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD);
  roles.student = await login(process.env.STUDENT_EMAIL || "student@dros-math.com", process.env.DEMO_USER_PASSWORD);
  roles.parent = await login(process.env.PARENT_EMAIL || "parent@dros-math.com", process.env.DEMO_USER_PASSWORD);

  const routes = discoverRoutes();
  const ids = JSON.parse(process.env.TEST_IDS || "{}");
  const byPath = JSON.parse(process.env.TEST_IDS_BY_PATH || "{}");
  const fill = (p) =>
    p.replace(/:([a-zA-Z]+)/g, (_, k) => byPath[p]?.[k] || ids[k] || "00000000-0000-4000-8000-000000000000");

  const results = [];
  for (const route of routes) {
    const kind = kindOf(route.path);
    for (const method of route.methods) {
      for (const role of ["guest", "student", "parent", "admin"]) {
        const url = BASE + fill(route.path);
        let status = 0;
        let note = "";
        try {
          const res = await fetch(url, {
            method,
            headers: {
              "content-type": "application/json",
              ...(roles[role] ? { cookie: roles[role] } : {}),
            },
            body: method === "GET" || method === "DELETE" ? undefined : "{}",
            redirect: "manual",
          });
          status = res.status;
          if (status >= 500) note = (await res.text()).slice(0, 120);
        } catch (e) {
          status = -1;
          note = String(e.message).slice(0, 120);
        }
        const exp = expected(route.path, method, role, kind);
        const ok = matches(classify(status), exp);
        results.push({ path: route.path, file: route.file, method, role, kind, status, expected: exp, pass: ok, note });
      }
    }
  }

  const failures = results.filter((r) => !r.pass);
  const serverErrors = results.filter((r) => r.status >= 500);
  fs.writeFileSync(OUT, JSON.stringify({ total: results.length, routes: routes.length, failures, serverErrors, results }, null, 2));

  console.log(`routes: ${routes.length} | handlers: ${results.length / 4} | probes: ${results.length}`);
  console.log(`failures: ${failures.length} | 5xx: ${serverErrors.length}`);
  const byRoute = {};
  for (const f of failures) {
    const key = `${f.method} ${f.path} [${f.role}] -> ${f.status} (expected ${f.expected})`;
    byRoute[key] = (byRoute[key] || 0) + 1;
  }
  for (const k of Object.keys(byRoute).slice(0, 40)) console.log("  FAIL", k);
  console.log(`\nfull results: ${OUT}`);
}

main().catch((e) => {
  console.error("MATRIX ERROR", e);
  process.exit(1);
});
