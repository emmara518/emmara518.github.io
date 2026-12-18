/**
 * يشغّل بوابات المطابقة P1..P8 على build إنتاجي، ويطلع نتيجة كل بوابة برقمها.
 *
 *   node scripts/gates/parity-run.mjs                 # يبني الخدمة بنفسه على 3311 ويشغّل الثمانية
 *   node scripts/gates/parity-run.mjs --only P1,P4    # بوابات محددة
 *   BASE=http://localhost:3000 node scripts/gates/parity-run.mjs --only P3   # على سيرفر شغال
 *
 * البوابات بتقرأ المتوقع من scripts/gates/parity/spec/*.json (قياس المرجع).
 * بوابة خضراء معناها كل بند مقيس طابق؛ «غير مقيس» مش نجاح، وexit 2 بيقول كده.
 */
import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "..", "..");
const GATES = [
  { id: "P1", file: "parity-p1-nav.mjs", title: "الأسماء والترتيب" },
  { id: "P2", file: "parity-p2-screens.mjs", title: "كل شاشة تفتح" },
  { id: "P3", file: "parity-p3-tables.mjs", title: "أعمدة الجداول" },
  { id: "P4", file: "parity-p4-labels.mjs", title: "ليبل الحقول" },
  { id: "P5", file: "parity-p5-buttons.mjs", title: "مفيش زرار ميت" },
  { id: "P6", file: "parity-p6-styles.mjs", title: "الستايل بالقياس" },
  { id: "P7", file: "parity-p7-forms.mjs", title: "الفورمات" },
  { id: "P8", file: "parity-p8-viewports.mjs", title: "1440 و390" },
];

const args = process.argv.slice(2);
const argOf = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? fallback : args[i + 1];
};
const only = (argOf("only", "") || "").split(",").map((s) => s.trim()).filter(Boolean);
const PORT = Number(argOf("port", process.env.PARITY_PORT || 3311));
let BASE = (argOf("base", process.env.BASE || "") || "").replace(/\/+$/, "");
const DEMO_PASSWORD = process.env.DEMO_USER_PASSWORD || "Dros!2026parity";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "Adm1nDros!2026";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let server = null;
const stopServer = () => {
  if (server && !server.killed) {
    server.kill("SIGTERM");
    server = null;
  }
};

/**
 * A stale `.next` serves old CSS: the Turbopack cache made a whole round of
 * measurements lie (2026-12-18). Every run that builds wipes it first.
 */
function cleanBuild() {
  console.log("info مسح .next (كاش البايت بيخدم CSS قديم) ثم build نضيف");
  rmSync(join(ROOT, ".next"), { recursive: true, force: true });
  const build = spawnSync(join(ROOT, "node_modules", ".bin", "next"), ["build"], {
    cwd: ROOT,
    env: { ...process.env, NODE_ENV: "production" },
    stdio: "inherit",
  });
  if (build.status !== 0) {
    console.error("الـbuild فشل — مفيش قياس على build قديم.");
    process.exit(2);
  }
}

async function boot() {
  if (BASE) return;
  if (!existsSync(join(ROOT, ".next", "BUILD_ID"))) {
    console.error(`مفيش build إنتاجي في ${ROOT}/.next — شغّل npm run build الأول.`);
    process.exit(2);
  }
  BASE = `http://localhost:${PORT}`;
  // A fresh database every run: reusing one hides schema defects (an ALTER
  // before CREATE only fails on an empty database). `--keep-db` opts out.
  const dbDir = join(process.env.TMPDIR || "/tmp", `parity-db-${PORT}`);
  if (!args.includes("--keep-db")) rmSync(dbDir, { recursive: true, force: true });
  mkdirSync(dbDir, { recursive: true });
  console.log(`info تشغيل build إنتاجي على ${BASE} (قاعدة ${dbDir})`);
  server = spawn(join(ROOT, "node_modules", ".bin", "next"), ["start", "-p", String(PORT), "-H", "127.0.0.1"], {
    cwd: ROOT,
    env: {
      ...process.env,
      NODE_ENV: "production",
      SEED_DEMO: "true",
      DEMO_USER_PASSWORD: DEMO_PASSWORD,
      ADMIN_EMAIL: process.env.ADMIN_EMAIL || "admin",
      ADMIN_PASSWORD,
      SESSION_SECRET: process.env.SESSION_SECRET || "parity-gates-secret",
      PGLITE_DATA_DIR: dbDir,
      DEMO_TOPUP_ENABLED: "true",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  const collect = (chunk) => {
    log += String(chunk);
    if (process.env.PARITY_SERVER_LOG) process.stdout.write(`[server] ${chunk}`);
  };
  server.stdout.on("data", collect);
  server.stderr.on("data", collect);
  server.on("exit", (code) => {
    if (code !== 0 && code !== null) console.error(`info الخدمة وقفت بكود ${code}`);
  });

  const deadline = Date.now() + 120000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(BASE + "/api/v1/courses", { signal: AbortSignal.timeout(4000) });
      if (res.status < 500) return;
    } catch {}
    await sleep(1000);
  }
  console.error("الخدمة ما فاقتش في دقيقتين. آخر اللوج:");
  console.error(log.slice(-2000));
  stopServer();
  process.exit(2);
}

function runGate(gate) {
  return new Promise((resolvePromise) => {
    const jsonPath = join(process.env.TMPDIR || "/tmp", `parity-${gate.id}-${PORT}.json`);
    try { rmSync(jsonPath, { force: true }); } catch {}
    const child = spawn(process.execPath, [join(HERE, gate.file)], {
      cwd: ROOT,
      env: {
        ...process.env,
        BASE,
        DEMO_USER_PASSWORD: DEMO_PASSWORD,
        ADMIN_PASSWORD,
        PARITY_JSON: jsonPath,
      },
      stdio: "inherit",
    });
    child.on("exit", (code) => {
      let payload = null;
      try { payload = JSON.parse(readFileSync(jsonPath, "utf8")); } catch {}
      resolvePromise({ ...gate, code: code === null ? 2 : code, payload });
    });
  });
}

const selected = only.length ? GATES.filter((g) => only.includes(g.id)) : GATES;
if (selected.length === 0) {
  console.error(`بوابات مش معروفة: ${only.join(", ")} — المتاح: ${GATES.map((g) => g.id).join(", ")}`);
  process.exit(2);
}

const results = [];
try {
  if (args.includes("--build")) cleanBuild();
  await boot();
  for (const gate of selected) {
    console.log("");
    results.push(await runGate(gate));
  }
} finally {
  stopServer();
}

const icon = (code, payload) => (!payload ? "لم يعمل" : code === 0 ? "PASS" : code === 1 ? "FAIL" : "غير مقيس");
console.log("\n════════ نتيجة بوابات المطابقة ════════");
for (const r of results) {
  const p = r.payload;
  const detail = p ? `${p.passed} سليم · ${p.failed} مخالفة · ${p.unmeasured} غير مقيس` : "مفيش تقرير";
  console.log(`${r.id}  ${icon(r.code, p).padEnd(9)} ${r.title.padEnd(22)} ${detail}`);
}
const anyFail = results.some((r) => r.code === 1);
const anyBroken = results.some((r) => !r.payload);
if (anyBroken) console.log("\nفي بوابة ما اشتغلتش أصلاً (مفيش تقرير) — ده عطل تشغيل، مش نتيجة قياس.");
const anyPass = results.some((r) => r.code === 0);
const anyUnmeasured = results.some((r) => r.code === 2);
console.log(
  anyFail
    ? "\nالحكم: أحمر — بوابة واحدة حمرا كافية تمنع الدمج."
    : anyPass
      ? `\nالحكم: خضراء${anyUnmeasured ? " جزئيًا — فيه بوابات لسه غير مقيسة (محتاجة spec المرجع)" : ""}.`
      : "\nالحكم: مفيش ولا بند اتقاس — مفيش spec. مش نجاح.",
);
process.exit(anyFail ? 1 : anyPass ? 0 : 2);
