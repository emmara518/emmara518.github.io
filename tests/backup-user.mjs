import fs from "node:fs";
import pg from "pg";
const c = new pg.Client({ connectionString: fs.readFileSync("/tmp/plat/.dburl", "utf8").trim(), ssl: { rejectUnauthorized: false } });
await c.connect();
const q = async (s, p) => (await c.query(s, p)).rows;
const target = "stu080037@test.com";
const users = await q("select * from users where email = $1", [target]);
if (users.length !== 1) { console.log("EXPECTED 1 ROW, GOT", users.length); process.exit(2); }
const u = users[0];
console.log("account:", JSON.stringify({ id: u.id, email: u.email, role: u.role, name: u.name, phone: u.phone, created_at: u.created_at, verified: u.email_verified ?? u.is_verified ?? null }));
// every table that has a user_id / student_id / parent_id style column pointing at users
const cols = await q(`select table_name, column_name, is_nullable from information_schema.columns where table_schema='public' and column_name in ('user_id','student_id','parent_id','teacher_id','assistant_id','actor_id','child_id','created_by') order by table_name`);
const related = {};
for (const { table_name, column_name } of cols) {
  const rows = await q(`select * from "${table_name}" where "${column_name}" = $1`, [u.id]);
  if (rows.length) related[`${table_name}.${column_name}`] = rows;
}
// rows that reference the user by email instead of id
const emailRefs = await q(`select table_name, column_name from information_schema.columns where table_schema='public' and data_type in ('text','character varying') and column_name ilike '%email%'`);
const emailRelated = {};
for (const { table_name, column_name } of emailRefs) {
  if (table_name === "users" && column_name === "email") continue;
  const rows = await q(`select * from "${table_name}" where "${column_name}" = $1`, [target]);
  if (rows.length) emailRelated[`${table_name}.${column_name}`] = rows;
}
const payments = related["payments.user_id"] || [];
const realMoney = payments.filter((p) => (p.status || "").toLowerCase() === "paid" || Number(p.amount || 0) > 0);
console.log("related tables:", Object.entries(related).map(([k, v]) => `${k}=${v.length}`).join(", ") || "none");
console.log("email refs:", Object.entries(emailRelated).map(([k, v]) => `${k}=${v.length}`).join(", ") || "none");
console.log("payments:", payments.length, "| with money/paid:", realMoney.length);
const out = { exported_at: new Date().toISOString(), target_email: target, user: u, related, email_related: emailRelated };
fs.writeFileSync("/tmp/plat/audit/deleted-user-backup.json", JSON.stringify(out, null, 1), { mode: 0o600 });
console.log("backup written:", "/tmp/plat/audit/deleted-user-backup.json", fs.statSync("/tmp/plat/audit/deleted-user-backup.json").size, "bytes");
// FK constraints that would block a delete
const fks = await q(`select tc.table_name, kcu.column_name, rc.delete_rule from information_schema.table_constraints tc join information_schema.key_column_usage kcu on tc.constraint_name = kcu.constraint_name join information_schema.referential_constraints rc on rc.constraint_name = tc.constraint_name join information_schema.constraint_column_usage ccu on ccu.constraint_name = tc.constraint_name where tc.constraint_type='FOREIGN KEY' and ccu.table_name='users' order by tc.table_name`);
console.log("FKs -> users:", fks.map((f) => `${f.table_name}.${f.column_name}:${f.delete_rule}`).join(", "));
await c.end();
