import fs from "node:fs";
import pg from "pg";
const raw = fs.readFileSync("/home/sandbox/.vault/supabase-dros-math-connection-string-84debc/password", "utf8").trim();
console.log("len", raw.length, "starts", raw.slice(0, 21), "| hash?", raw.includes("#"), "| q?", raw.includes("?"), "| endsPostgres", raw.endsWith("/postgres"));
const afterScheme = raw.split("://")[1] || "";
const atIdx = afterScheme.lastIndexOf("@");
const userinfo = afterScheme.slice(0, atIdx);
const hostpart = afterScheme.slice(atIdx + 1);
const user = userinfo.split(":")[0];
const pw = userinfo.slice(user.length + 1);
console.log("user", user, "| pwlen", pw.length, "| host", hostpart.split("/")[0].replace(/^db\./, "db."));
const ref = "nuszuxgrnjjeudvkydeb";
const cands = [];
for (const enc of [false, true]) {
  const p = enc ? encodeURIComponent(decodeURIComponent(pw)) : pw;
  cands.push([`raw-${enc ? "enc" : "asis"}`, `postgresql://postgres.${ref}:${p}@aws-1-eu-west-1.pooler.supabase.com:5432/postgres`]);
}
for (const [label, conn] of cands) {
  const c = new pg.Client({ connectionString: conn, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 8000 });
  try {
    await c.connect();
    const r = await c.query("select current_user u");
    console.log("OK", label, r.rows[0].u);
    fs.writeFileSync("/tmp/plat/.dburl", conn, { mode: 0o600 });
    await c.end(); process.exit(0);
  } catch (e) { console.log("FAIL", label, String(e.message).slice(0, 90)); }
  finally { await c.end().catch(() => {}); }
}
process.exit(2);
