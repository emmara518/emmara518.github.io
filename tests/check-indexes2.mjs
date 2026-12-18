import { PGlite } from "@electric-sql/pglite";
const db = new PGlite("data/pglite");
await db.waitReady;
await db.exec("set enable_seqscan = off");
const plan = await db.query("explain select * from lessons where course_id = (select id from courses limit 1)");
console.log(plan.rows.map((r) => r["QUERY PLAN"]).join("\n").slice(0, 300));
const count = await db.query("select count(*)::int n from pg_indexes where schemaname='public' and indexname like '%_idx'");
console.log("custom indexes:", count.rows[0].n);
await db.close();
