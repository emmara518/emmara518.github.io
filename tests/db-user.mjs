import fs from "node:fs";
import pg from "pg";
const raw = fs.readFileSync("/home/sandbox/.vault/supabase-dros-math-connection-string-84debc/password", "utf8").trim();
const after = raw.split("://")[1];
const atIdx = after.lastIndexOf("@");
const userinfo = after.slice(0, atIdx);
const user = userinfo.split(":")[0];
const pw = userinfo.slice(user.length + 1);
const ref = "nuszuxgrnjjeudvkydeb";
const variants = [
  ["postgres", "postgres"],
  [`postgres.${ref}`, "postgres"],
  [`postgres.${ref}`, ref],
];
for (const [u, d] of variants) {
  for (const port of [5432, 6543]) {
    const conn = `postgresql://${u}:${encodeURIComponent(pw)}@aws-1-eu-west-1.pooler.supabase.com:${port}/${d}`;
    const c = new pg.Client({ connectionString: conn, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 6000 });
    try {
      await c.connect();
      const q = await c.query("select current_user u, current_database() d");
      console.log("OK", u, d, port, q.rows[0].u, q.rows[0].d);
      fs.writeFileSync("/tmp/plat/.dburl", conn, { mode: 0o600 });
      await c.end(); process.exit(0);
    } catch (e) { console.log("fail", u, d, port, "|", String(e.message).slice(0, 70)); }
    finally { await c.end().catch(() => {}); }
  }
}
process.exit(2);
