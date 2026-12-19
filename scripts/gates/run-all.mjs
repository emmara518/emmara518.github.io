/**
 * يشغّل كل بوابات الريبو على build إنتاجي واحد، ويطبع exit code لكل بوابة.
 *
 *   node scripts/gates/run-all.mjs                 # كله
 *   node scripts/gates/run-all.mjs --list          # يعرض البوابات
 *   node scripts/gates/run-all.mjs --only parity,access,paywall
 *   node scripts/gates/run-all.mjs --skip motion   # يقفز حاجة
 *   BASE=http://localhost:3000 node scripts/gates/run-all.mjs   # على سيرفر شغال
 *
 * كل بوابة بتشتغل في عملية لوحدها بـBASE وDEMO_USER_PASSWORD وADMIN_PASSWORD.
 * بوابة بتخرج 0 = سليمة، 1 = مخالفة، 2 = مش قادرة تقيس، أي كود تاني = عطل تشغيل.
 */
import { spawn, spawnSync } from "node:child_process";
import { readdirSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "..", "..");
const args = process.argv.slice(2);
const argOf = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? fallback : args[i + 1];
};
const only = (argOf("only", "") || "").split(",").map((s) => s.trim()).filter(Boolean);

/* Several gates write: they upload a memo, adjust a wallet, cancel a
   subscription, then clean up. Against production those writes land on real
   students' rows for as long as the gate runs, so the runner refuses any BASE
   that is not this machine. Override only for a throwaway database. */
const BASE_URL = process.env.BASE || "http://localhost:3000";
const baseHost = (() => {
  try {
    return new URL(BASE_URL).hostname;
  } catch {
    return "";
  }
})();
const localHost = baseHost === "localhost" || baseHost === "127.0.0.1" || baseHost === "::1";
if (!localHost && process.env.ALLOW_REMOTE_GATES !== "yes") {
  console.error(
    `refused: BASE=${BASE_URL} is not this machine. These gates write to the database ` +
      `(uploads, wallet adjustments, cancellations). Run them against a local build, or set ` +
      `ALLOW_REMOTE_GATES=yes for a throwaway database.`,
  );
  process.exit(2);
}
const skip = (argOf("skip", "") || "").split(",").map((s) => s.trim()).filter(Boolean);
const PORT = Number(argOf("port", process.env.ALLGATES_PORT || 3311));
let BASE = (argOf("base", process.env.BASE || "") || "").replace(/\/+$/, "");
const DEMO_PASSWORD = process.env.DEMO_USER_PASSWORD || "Dros!2026parity";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "Adm1nDros!2026";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ── the gate list: parity first, then every other gate script in the repo ── */
const PARITY = ["p1", "p2", "p3", "p4", "p5", "p6", "p7", "p8"];
const parityFile = (id) => `parity-${id}-${{ p1: "nav", p2: "screens", p3: "tables", p4: "labels", p5: "buttons", p6: "styles", p7: "forms", p8: "viewports" }[id]}.mjs`;
const others = readdirSync(HERE)
  .filter((f) => f.endsWith(".mjs"))
  .filter((f) => !f.startsWith("parity-") && !["parity-run.mjs", "run-all.mjs", "lib"].includes(f))
  .sort();

const gates = [
  ...PARITY.map((id) => ({ id: `parity:${id}`, file: parityFile(id) })),
  ...others.map((f) => ({ id: f.replace(/\.mjs$/, ""), file: f })),
];
const selected = gates.filter(
  (g) => (only.length === 0 || only.some((o) => g.id === o || g.id.endsWith(`:${o}`))) && !skip.includes(g.id),
);

if (args.includes("--list")) {
  for (const g of gates) console.log(`${g.id.padEnd(26)} ${g.file}`);
  process.exit(0);
}
if (selected.length === 0) {
  console.error(`مفيش بوابات مطابقة للفلتر. المتاح: ${gates.map((g) => g.id).join(", ")}`);
  process.exit(2);
}

/* ── one production server for the whole run ── */
let server = null;
const stopServer = () => {
  if (server && !server.killed) server.kill("SIGTERM");
  server = null;
};

async function boot() {
  if (BASE) return;
  if (!existsSync(join(ROOT, ".next", "BUILD_ID"))) {
    console.error(`مفيش build إنتاجي في ${ROOT}/.next — شغّل npm run build الأول (أو استخدم --build).`);
    process.exit(2);
  }
  if (args.includes("--build")) {
    console.log("info مسح .next ثم build نضيف");
    rmSync(join(ROOT, ".next"), { recursive: true, force: true });
    const build = spawnSync(join(ROOT, "node_modules", ".bin", "next"), ["build"], { cwd: ROOT, env: { ...process.env, NODE_ENV: "production" }, stdio: "inherit" });
    if (build.status !== 0) process.exit(2);
  }
  BASE = `http://localhost:${PORT}`;
  // A fresh database every run: reusing one hides schema defects (an ALTER
  // before CREATE only fails on an empty database). `--keep-db` opts out.
  const dbDir = join(process.env.TMPDIR || "/tmp", `allgates-db-${PORT}`);
  if (!args.includes("--keep-db")) rmSync(dbDir, { recursive: true, force: true });
  mkdirSync(dbDir, { recursive: true });
  console.log(`info build إنتاجي على ${BASE} (قاعدة ${dbDir})`);
  server = spawn(join(ROOT, "node_modules", ".bin", "next"), ["start", "-p", String(PORT), "-H", "127.0.0.1"], {
    cwd: ROOT,
    env: {
      ...process.env,
      NODE_ENV: "production",
      SEED_DEMO: "true",
      DEMO_USER_PASSWORD: DEMO_PASSWORD,
      ADMIN_EMAIL: process.env.ADMIN_EMAIL || "admin",
      ADMIN_PASSWORD,
      SESSION_SECRET: process.env.SESSION_SECRET || "allgates-secret",
      PGLITE_DATA_DIR: dbDir,
      DEMO_TOPUP_ENABLED: "true",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  server.stdout.on("data", (c) => { log += String(c); if (process.env.ALLGATES_LOG) process.stdout.write(`[server] ${c}`); });
  server.stderr.on("data", (c) => { log += String(c); });
  const deadline = Date.now() + 120000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(BASE + "/api/v1/courses", { signal: AbortSignal.timeout(4000) });
      if (res.status < 500) return;
    } catch {}
    await sleep(1000);
  }
  console.error("الخدمة ما فاقتش. آخر اللوج:\n" + log.slice(-1500));
  stopServer();
  process.exit(2);
}

const run = (gate) =>
  new Promise((res) => {
    const started = Date.now();
    let out = "";
    const child = spawn(process.execPath, [join(HERE, gate.file)], {
      cwd: ROOT,
      env: { ...process.env, BASE, DEMO_USER_PASSWORD: DEMO_PASSWORD, ADMIN_PASSWORD, PARITY_BRANCH: process.env.PARITY_BRANCH || "" },
    });
    child.stdout.on("data", (c) => { out += String(c); });
    child.stderr.on("data", (c) => { out += String(c); });
    child.on("exit", (code) => {
      const lines = out.split("\n");
      const verdict = lines.filter((l) => /passed|failed|FAILED|verification|مخالفة|UNMEASURED/.test(l)).slice(-1)[0] || lines.slice(-2).join(" ").slice(0, 160);
      const fails = lines.filter((l) => l.startsWith("FAIL")).slice(0, 3);
      res({ ...gate, code: code === null ? 99 : code, ms: Date.now() - started, verdict: verdict.trim(), fails, out });
    });
  });

const results = [];
try {
  await boot();
  for (const gate of selected) {
    const r = await run(gate);
    results.push(r);
    const mark = r.code === 0 ? "PASS" : r.code === 1 ? "FAIL" : r.code === 2 ? "SKIP" : "CRASH";
    console.log(`${mark.padEnd(5)} ${r.id.padEnd(26)} ${String(r.ms).padStart(6)}ms  ${r.verdict.slice(0, 120)}`);
    for (const f of r.fails) console.log(`      ${f.slice(0, 160)}`);
  }
} finally {
  stopServer();
}

const summary = {
  base: BASE,
  branch: process.env.PARITY_BRANCH || null,
  at: new Date().toISOString(),
  gates: results.map(({ out, ...rest }) => rest),
};
writeFileSync(join(process.env.TMPDIR || "/tmp", `allgates-${PORT}.json`), JSON.stringify(summary, null, 2));

console.log("\n════════ كل البوابات ════════");
for (const r of results) {
  const mark = r.code === 0 ? "PASS" : r.code === 1 ? "FAIL" : r.code === 2 ? "غير مقيس" : "عطل";
  console.log(`${r.id.padEnd(26)} ${mark.padEnd(9)} exit=${r.code}`);
}
const bad = results.filter((r) => r.code !== 0);
console.log(
  bad.length === 0
    ? `\n${results.length} بوابة كلها خضرا.`
    : `\n${bad.length} من ${results.length} مش خضرا: ${bad.map((r) => `${r.id}=${r.code}`).join(" · ")}`,
);
process.exit(results.some((r) => r.code !== 0) ? 1 : 0);
