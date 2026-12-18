import fs from "node:fs";
import pg from "pg";
const raw = fs.readFileSync("/home/sandbox/.vault/supabase-dros-math-connection-string-2-2e6705/password", "utf8").trim();
const safe = raw.replace(/:[^:@/]+@/, ":•••@");
console.log("value shape:", safe.slice(0, 90) + (safe.length > 90 ? "…" : ""), "| len", raw.length);
const after = raw.split("://")[1] || "";
const at = after.lastIndexOf("@");
const userinfo = after.slice(0, at);
const user = userinfo.split(":")[0];
const pw = userinfo.slice(user.length + 1);
const host = at >= 0 ? after.slice(at + 1).split("/")[0].split("?")[0] : "";
const ref = "nuszuxgrnjjeudvkydeb";
const cands = [
  ["as-given", raw],
  ["pooler-aws-1-session", `postgresql://postgres.${ref}:${encodeURIComponent(pw)}@aws-1-eu-west-1.pooler.supabase.com:5432/postgres`],
  ["pooler-aws-1-tx", `postgresql://postgres.${ref}:${encodeURIComponent(pw)}@aws-1-eu-west-1.pooler.supabase.com:6543/postgres`],
];
for (const [label, conn] of cands) {
  const c = new pg.Client({ connectionString: conn, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 9000 });
  try {
    await c.connect();
    const q = await c.query("select current_user u, current_database() d, version() v");
    console.log("OK  ", label, "|", q.rows[0].u, q.rows[0].d, "|", String(q.rows[0].v).split(",")[0]);
    const t = await c.query("select count(*)::int n from information_schema.tables where table_schema='public'");
    console.log("     public tables:", t.rows[0].n);
    fs.writeFileSync("/tmp/plat/.dburl", conn, { mode: 0o600 });
    await c.end(); process.exit(0);
  } catch (e) { console.log("FAIL", label, "|", String(e.message).slice(0, 100)); }
  finally { await c.end().catch(() => {}); }
}
console.log("host in value:", host);
process.exit(2);
