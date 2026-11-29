import { Pool } from "pg";
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
const p = new Pool({ connectionString: process.env.DATABASE_URL });
const leftovers = await p.query("select id, slug, title, status from courses where slug like 'cto-test-%'");
console.log("leftovers:", JSON.stringify(leftovers.rows));
for (const c of leftovers.rows) {
  await p.query("delete from courses where id=$1", [c.id]);
  console.log("deleted", c.slug);
}
await p.end();
