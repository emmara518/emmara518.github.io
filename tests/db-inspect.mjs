import fs from "node:fs";
import pg from "pg";
const conn = fs.readFileSync("/tmp/plat/.dburl", "utf8").trim();
const c = new pg.Client({ connectionString: conn, ssl: { rejectUnauthorized: false } });
await c.connect();
const t = await c.query("select table_name from information_schema.tables where table_schema='public' order by 1");
console.log("tables:", t.rows.map((r) => r.table_name).join(", "));
for (const name of ["users", "courses", "orders", "exams", "questions", "subscriptions"]) {
  if (!t.rows.some((r) => r.table_name === name)) continue;
  const n = await c.query(`select count(*)::int n from "${name}"`);
  console.log("count", name, n.rows[0].n);
}
const roles = t.rows.some((r) => r.table_name === "users") ? await c.query("select role, count(*)::int n from users group by 1 order by 2 desc").catch((e) => ({ rows: [{ err: e.message }] })) : { rows: [] };
console.log("roles:", JSON.stringify(roles.rows));
await c.end();
