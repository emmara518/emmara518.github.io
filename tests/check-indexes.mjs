import { PGlite } from "@electric-sql/pglite";
const db = new PGlite("data/pglite");
await db.waitReady;
const idx = await db.query("select indexname from pg_indexes where schemaname='public' and indexname like '%_idx' order by 1");
console.log("indexes present:", idx.rows.length);
const plan = await db.query("explain analyze select * from lessons where course_id = (select id from courses limit 1)");
console.log(plan.rows.map((r) => r["QUERY PLAN"]).join("\n"));
await db.close();
