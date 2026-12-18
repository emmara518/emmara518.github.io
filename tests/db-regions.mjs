import fs from "node:fs";
import pg from "pg";
const raw = fs.readFileSync("/home/sandbox/.vault/supabase-dros-math-connection-string-84debc/password", "utf8").trim();
const after = raw.split("://")[1];
const atIdx = after.lastIndexOf("@");
const userinfo = after.slice(0, atIdx);
const user = userinfo.split(":")[0];
const pw = userinfo.slice(user.length + 1);
const ref = "nuszuxgrnjjeudvkydeb";
const regions = ["eu-west-1", "eu-central-1", "eu-west-2", "eu-north-1", "us-east-1", "us-west-1"];
for (const r of regions) {
  for (const p of ["aws-0", "aws-1"]) {
    const host = `${p}-${r}.pooler.supabase.com`;
    const conn = `postgresql://postgres.${ref}:${encodeURIComponent(pw)}@${host}:5432/postgres`;
    const c = new pg.Client({ connectionString: conn, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 6000 });
    try {
      await c.connect();
      const q = await c.query("select current_user u, current_database() d");
      console.log("OK  ", host, q.rows[0].u, q.rows[0].d);
      fs.writeFileSync("/tmp/plat/.dburl", conn, { mode: 0o600 });
      await c.end(); process.exit(0);
    } catch (e) {
      const m = String(e.message);
      const tag = m.includes("not found") ? "NO-TENANT" : m.includes("password authentication failed") ? "AUTH-FAIL(tenant exists)" : m.slice(0, 60);
      console.log("fail", host, "|", tag);
    } finally { await c.end().catch(() => {}); }
  }
}
process.exit(2);
