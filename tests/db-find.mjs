import fs from "node:fs";
import pg from "pg";
import { URL } from "node:url";
const raw = fs.readFileSync("/home/sandbox/.vault/supabase-dros-math-connection-string-84debc/password", "utf8").trim();
const u = new URL(raw);
const ref = u.hostname.split(".")[1];
const pass = decodeURIComponent(u.password);
const cands = [
  { label: "direct-ipv6", conn: raw, ssl: { rejectUnauthorized: false } },
  ...["aws-0", "aws-1"].map((p) => ({
    label: `pooler-${p}-eu-west-1-5432`,
    conn: `postgresql://postgres.${ref}:${encodeURIComponent(pass)}@${p}-eu-west-1.pooler.supabase.com:5432/postgres`,
    ssl: { rejectUnauthorized: false },
  })),
  ...["aws-0", "aws-1"].map((p) => ({
    label: `pooler-${p}-eu-west-1-6543`,
    conn: `postgresql://postgres.${ref}:${encodeURIComponent(pass)}@${p}-eu-west-1.pooler.supabase.com:6543/postgres`,
    ssl: { rejectUnauthorized: false },
  })),
];
for (const c of cands) {
  const client = new pg.Client({ connectionString: c.conn, ssl: c.ssl, connectionTimeoutMillis: 8000 });
  try {
    await client.connect();
    const r = await client.query("select current_database() db, current_user usr, version() v");
    console.log("OK  ", c.label, "|", r.rows[0].db, "|", String(r.rows[0].v).split(",")[0]);
    fs.writeFileSync("/tmp/plat/.dburl", c.conn, { mode: 0o600 });
    await client.end();
    process.exit(0);
  } catch (e) {
    console.log("FAIL", c.label, "|", String(e.message).slice(0, 110));
  } finally { await client.end().catch(() => {}); }
}
process.exit(2);
