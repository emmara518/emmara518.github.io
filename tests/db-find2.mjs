import fs from "node:fs";
import pg from "pg";
import { URL } from "node:url";
const raw = fs.readFileSync("/home/sandbox/.vault/supabase-dros-math-connection-string-84debc/password", "utf8").trim();
const u = new URL(raw);
const ref = u.hostname.split(".")[1];
const pwRaw = u.password;
const variants = [
  ["as-is", pwRaw],
  ["decoded", decodeURIComponent(pwRaw)],
];
for (const [name, pw] of variants) {
  for (const enc of [false, true]) {
    const p = enc ? encodeURIComponent(pw) : pw;
    const conn = `postgresql://postgres.${ref}:${p}@aws-1-eu-west-1.pooler.supabase.com:5432/postgres`;
    const client = new pg.Client({ connectionString: conn, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 8000 });
    try {
      await client.connect();
      const r = await client.query("select current_user u, current_database() d");
      console.log("OK", name, "enc=" + enc, "|", r.rows[0].u, r.rows[0].d);
      fs.writeFileSync("/tmp/plat/.dburl", conn, { mode: 0o600 });
      await client.end(); process.exit(0);
    } catch (e) {
      console.log("FAIL", name, "enc=" + enc, "|", String(e.message).slice(0, 90));
    } finally { await client.end().catch(() => {}); }
  }
}
console.log("pwlen", pwRaw.length, "hasPct", pwRaw.includes("%"), "special", /[^A-Za-z0-9]/.test(decodeURIComponent(pwRaw)));
process.exit(2);
