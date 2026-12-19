import { PGlite } from "@electric-sql/pglite";
const db = new PGlite("/tmp/pglite-g6");
await db.waitReady;
const u = await db.query("select id,name,email from users where email='student@dros-math.com'");
const student = u.rows[0];
const c = await db.query("select id,title,slug,status from courses where status='published' and title like 'QA TEST كورس مجاني ب%' limit 1");
const course = c.rows[0];
console.log("student",student?.id,"course",course?.id,course?.title);
const existing = await db.query("select id,status from subscriptions where user_id=$1 and course_id=$2",[student.id,course.id]);
console.log("existing subs",JSON.stringify(existing.rows));
if(existing.rows.length===0){
  await db.query("insert into subscriptions (user_id,course_id,status) values ($1,$2,'cancelled')",[student.id,course.id]);
  console.log("inserted cancelled subscription");
} else {
  await db.query("update subscriptions set status='cancelled' where id=$1",[existing.rows[0].id]);
  console.log("set existing to cancelled");
}
const after = await db.query("select id,status from subscriptions where user_id=$1 and course_id=$2",[student.id,course.id]);
console.log("now",JSON.stringify(after.rows));
await db.close();
