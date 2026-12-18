import fs from "node:fs";
import pg from "pg";
const c = new pg.Client({ connectionString: fs.readFileSync("/tmp/plat/.dburl", "utf8").trim(), ssl: { rejectUnauthorized: false } });
await c.connect();
const q = async (s, p) => (await c.query(s, p)).rows;
const EMAIL = "stu080037@test.com";
const rows = await q("select id, email, role, name from users where email=$1", [EMAIL]);
if (rows.length !== 1) { console.log("ABORT: expected exactly 1 row, got", rows.length); process.exit(2); }
const u = rows[0];
if (!u.email.endsWith("@test.com")) { console.log("ABORT: not a @test.com account"); process.exit(2); }
const teaches = await q("select count(*)::int n from courses where teacher_id=$1", [u.id]);
if (teaches[0].n > 0) { console.log("ABORT: owns", teaches[0].n, "courses"); process.exit(2); }

const backup = JSON.parse(fs.readFileSync("/tmp/plat/audit/deleted-user-backup.json", "utf8"));
const orderIds = (backup.related["orders.user_id"] || []).map((o) => o.id);
const walletIds = (backup.related["wallet_accounts.user_id"] || []).map((w) => w.id);
const cols = async (t) => (await q("select column_name from information_schema.columns where table_name=$1", [t])).map((r) => r.column_name);
if (orderIds.length) {
  const ic = await cols("invoices");
  const oc = ic.includes("order_id") ? "order_id" : ic.includes("subscription_id") ? "subscription_id" : null;
  backup.invoices = oc ? await q(`select * from invoices where "${oc}" = any($1::uuid[])`, [orderIds]) : [];
  backup.invoices_col = oc;
}
if (walletIds.length) {
  const wc = await cols("wallet_transactions");
  const wcol = ["wallet_account_id", "wallet_id", "account_id"].find((k) => wc.includes(k));
  backup.wallet_transactions = wcol ? await q(`select * from wallet_transactions where "${wcol}" = any($1::uuid[])`, [walletIds]) : [];
  backup.wallet_col = wcol || null;
}
const pc = await cols("payments");
const pcol = ["user_id", "student_id"].find((k) => pc.includes(k));
backup.payments_rows = pcol ? (await q(`select * from payments where "${pcol}"=$1`, [u.id])) : [];
fs.writeFileSync("/tmp/plat/audit/deleted-user-backup.json", JSON.stringify(backup, null, 1), { mode: 0o600 });
console.log("backup:", fs.statSync("/tmp/plat/audit/deleted-user-backup.json").size, "bytes | invoices:", (backup.invoices || []).length, "| wallet_tx:", (backup.wallet_transactions || []).length, "| payments:", backup.payments_rows.length);

const snap = async () => (await q("select (select count(*) from users) users, (select count(*) from courses) courses, (select count(*) from orders) orders, (select count(*) from subscriptions) subs, (select count(*) from exam_attempts) attempts, (select count(*) from wallet_accounts) wallets"))[0];
console.log("before:", JSON.stringify(await snap()));
await c.query("begin");
try {
  await c.query("delete from users where id=$1", [u.id]);
  await c.query("commit");
  console.log("deleted:", u.id, u.email);
} catch (e) {
  await c.query("rollback");
  console.log("DELETE FAILED (rolled back):", String(e.message).slice(0, 200));
  await c.end(); process.exit(3);
}
console.log("after: ", JSON.stringify(await snap()));
console.log("still present:", (await q("select count(*)::int n from users where email=$1", [EMAIL]))[0].n);
console.log("orphans:", JSON.stringify((await q(`select
  (select count(*) from subscriptions s where not exists (select 1 from users x where x.id=s.user_id)) subs,
  (select count(*) from orders o where not exists (select 1 from users x where x.id=o.user_id)) orders,
  (select count(*) from sessions ss where not exists (select 1 from users x where x.id=ss.user_id)) sessions`))[0]));
await c.end();
