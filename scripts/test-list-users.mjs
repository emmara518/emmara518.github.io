import { Pool } from "pg";
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
const p = new Pool({ connectionString: process.env.DATABASE_URL });
const r = await p.query("select c.slug, c.title, count(l.id) as lessons from courses c left join lessons l on l.course_id=c.id where c.status='published' group by c.slug, c.title order by lessons desc limit 8");
console.log(JSON.stringify(r.rows, null, 1));
await p.end();
