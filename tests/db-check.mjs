import fs from "node:fs";
import pg from "pg";
const line = fs.readFileSync("/tmp/plat/.env.local", "utf8").split("\n").find((l) => l.startsWith("DATABASE_URL="));
if (!line) { console.log("NO_DATABASE_URL"); process.exit(1); }
const url = line.slice("DATABASE_URL=".length).trim().replace(/^["']|["']$/g, "");
console.log("scheme:", url.split(":")[0], "| has_password:", /:[^:@]+@/.test(url), "| host_tail:", url.split("@")[1]?.split("/")[0]?.replace(/^.*?\./, "***."));
const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 12000 });
try {
  await client.connect();
  const v = await client.query("select version() as v");
  console.log("CONNECTED", String(v.rows[0].v).split(",")[0]);
  const t = await client.query("select table_name from information_schema.tables where table_schema='public' order by 1");
  console.log("tables:", t.rows.length, t.rows.slice(0, 8).map((r) => r.table_name).join(","));
} catch (e) { console.log("CONNECT_FAILED:", String(e.message).slice(0, 200)); }
finally { await client.end().catch(() => {}); }
