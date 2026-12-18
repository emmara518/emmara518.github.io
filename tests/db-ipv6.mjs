import fs from "node:fs";
import net from "node:net";
import pg from "pg";
const raw = fs.readFileSync("/home/sandbox/.vault/supabase-dros-math-connection-string-84debc/password", "utf8").trim();
const after = raw.split("://")[1];
const atIdx = after.lastIndexOf("@");
const userinfo = after.slice(0, atIdx);
const user = userinfo.split(":")[0];
const pw = userinfo.slice(user.length + 1);
const addr = "2a05:d018:aa:4901:494f:8518:f453:67ba";
await new Promise((res) => {
  const s = net.connect({ host: addr, port: 5432, family: 6, timeout: 6000 });
  s.on("connect", () => { console.log("TCP6 OK"); s.destroy(); res(); });
  s.on("timeout", () => { console.log("TCP6 TIMEOUT"); s.destroy(); res(); });
  s.on("error", (e) => { console.log("TCP6 ERR", e.code); res(); });
});
const c = new pg.Client({ host: addr, port: 5432, user, password: pw, database: "postgres", ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 8000 });
try { await c.connect(); const r = await c.query("select current_user u, current_database() d"); console.log("PG6 OK", r.rows[0].u, r.rows[0].d); }
catch (e) { console.log("PG6 FAIL", String(e.message).slice(0, 120)); }
finally { await c.end().catch(() => {}); }
