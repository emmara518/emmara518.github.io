import { drizzle as drizzleNodePg } from "drizzle-orm/node-postgres";
import fs from "node:fs";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";
import { SCHEMA_SQL } from "./init-sql";
import { seedDatabase } from "./seed";
import * as schema from "./schema";

const databaseUrl = process.env.DATABASE_URL;

/**
 * `next build` prerenders pages, which used to run the bootstrap and the seed:
 * the admin password was generated during the build (printed only in the build
 * log) and a CI build could seed a production database. Schema only at build
 * time; seeding waits for the first runtime boot with the real environment.
 */
const isBuildPhase = process.env.NEXT_PHASE === "phase-production-build";

const isPlaceholderUrl = (url?: string) => {
  if (!url || !url.trim()) return true;
  const lower = url.toLowerCase();
  return (
    lower.includes("@host:") ||
    lower.includes("//host:") ||
    lower.includes("user:password@") ||
    lower.includes("placeholder") ||
    lower.includes("example.com") ||
    lower.includes("app_db") ||
    lower.includes("localhost:5432") ||
    lower.includes("127.0.0.1:5432")
  );
};

let pool: Pool | null = null;

/**
 * Fingerprint of the DDL itself.
 *
 * The schema script carries idempotent migrations ("ALTER TABLE ... ADD COLUMN
 * IF NOT EXISTS") that the project relies on running on every boot. Skipping it
 * with a hand-bumped version constant silently dropped a new column and broke a
 * page, so the marker now follows the script: any edit to init-sql.ts changes
 * the fingerprint and replays SCHEMA_SQL exactly once, and a boot with an
 * unchanged script skips it.
 */
function schemaFingerprint(): string {
  let hash = 5381;
  for (let i = 0; i < SCHEMA_SQL.length; i += 1) {
    hash = ((hash << 5) + hash + SCHEMA_SQL.charCodeAt(i)) | 0;
  }
  return `${SCHEMA_SQL.length}:${(hash >>> 0).toString(36)}`;
}

const SCHEMA_VERSION = schemaFingerprint();

async function isSchemaCurrent(targetPool: Pool): Promise<boolean> {
  try {
    const res = await targetPool.query<{ value: string }>(
      "select value from app_schema_meta where key = 'version' limit 1",
    );
    return res.rows[0]?.value === SCHEMA_VERSION;
  } catch {
    // Table missing (first boot after this change) or the probe itself failed:
    // fall through to the full bootstrap, which is idempotent.
    return false;
  }
}

async function markSchemaCurrent(targetPool: Pool): Promise<void> {
  await targetPool.query(
    "create table if not exists app_schema_meta (key text primary key, value text not null)",
  );
  await targetPool.query(
    "insert into app_schema_meta (key, value) values ('version', $1) on conflict (key) do update set value = excluded.value",
    [SCHEMA_VERSION],
  );
}
let dbInstance: any = null;

const globalForDb = globalThis as typeof globalThis & {
  __drosMathDbInstance?: any;
  __drosMathPool?: Pool;
  __drosMathPglite?: PGlite;
  __drosMathInitPromise?: Promise<void>;
};

if (globalForDb.__drosMathDbInstance) {
  dbInstance = globalForDb.__drosMathDbInstance;
  pool = globalForDb.__drosMathPool ?? null;
} else if (databaseUrl && !isPlaceholderUrl(databaseUrl)) {
  try {
    const isLocal = databaseUrl.includes("localhost") || databaseUrl.includes("127.0.0.1");
    // Concurrency: every serverless instance keeps its own small pool, so a
    // large `max` only multiplies connections against the database's limit and
    // makes the pooler refuse new clients. Five is enough to overlap the
    // queries of one instance; the pooler (transaction mode, port 6543) does
    // the real multiplexing.
    const max = Number(process.env.PG_POOL_MAX || 5);
    pool = new Pool({
      connectionString: databaseUrl,
      max,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 5_000,
      // A hung query must not hold a connection for the whole request budget.
      statement_timeout: Number(process.env.PG_STATEMENT_TIMEOUT_MS || 15_000),
      allowExitOnIdle: true,
      ssl: isLocal ? undefined : { rejectUnauthorized: false },
    });
    dbInstance = drizzleNodePg(pool, { schema });
    globalForDb.__drosMathPool = pool;
    globalForDb.__drosMathDbInstance = dbInstance;

    if (!globalForDb.__drosMathInitPromise) {
      globalForDb.__drosMathInitPromise = (async () => {
        try {
          if (!pool) return;
          if (isBuildPhase) {
            await pool.query(SCHEMA_SQL);
            console.log("[db] schema ready (build phase - seed skipped)");
            return;
          }
          // Cold start cost: every new serverless instance used to replay the
          // whole DDL and the seed before answering its first request, which is
          // where the ~1.5s first-request-after-idle came from. One cheap probe
          // now decides whether any of that work is needed at all.
          if (await isSchemaCurrent(pool)) return;
          await pool.query(SCHEMA_SQL);
          await seedDatabase(dbInstance);
          await markSchemaCurrent(pool);
          console.log("[db] External PostgreSQL initialized & seeded successfully");
        } catch (err: any) {
          console.warn("[db] External database migration/seed check:", err?.message || err);
        }
      })();
    }
  } catch (err) {
    console.warn("[db] Failed to initialize Pool with DATABASE_URL, falling back to embedded PGlite:", err);
  }
}

if (!dbInstance) {
  // Embedded Postgres (PGlite). It writes to disk so a restart keeps the data;
  // point PGLITE_DATA_DIR somewhere writable, or leave it unset on hosts with a
  // read-only filesystem (serverless) where it falls back to memory.
  const dataDir = process.env.PGLITE_DATA_DIR ?? "data/pglite";
  let pglite: PGlite;
  try {
    fs.mkdirSync(dataDir, { recursive: true });
    pglite = globalForDb.__drosMathPglite ?? new PGlite(dataDir);
    console.log(`[db] embedded database at ${dataDir}`);
  } catch (err) {
    console.warn("[db] cannot open the on-disk embedded database, using memory (data will NOT persist):", err);
    pglite = new PGlite();
  }
  globalForDb.__drosMathPglite = pglite;
  dbInstance = drizzlePglite(pglite, { schema });
  globalForDb.__drosMathDbInstance = dbInstance;

  if (!globalForDb.__drosMathInitPromise) {
    globalForDb.__drosMathInitPromise = (async () => {
      try {
        await pglite.exec(SCHEMA_SQL);
        if (isBuildPhase) {
          console.log("[db] embedded schema ready (build phase - seed skipped)");
        } else {
          await seedDatabase(dbInstance);
          console.log("[db] Embedded database initialized & seeded successfully");
        }
      } catch (err: any) {
        if (!err.message?.includes("already exists")) {
          console.error("[db] Error initializing embedded database:", err);
        }
      }
    })();
  }
}

export async function ensureDbReady(): Promise<void> {
  if (globalForDb.__drosMathInitPromise) {
    await globalForDb.__drosMathInitPromise;
  }
}

export { pool };

// Export a proxy for `db` that awaits DB initialization before executing query builders
function wrapWithInitCheck<T>(target: T): T {
  return new Proxy(target as any, {
    get(obj, prop, receiver) {
      const orig = Reflect.get(obj, prop, receiver);
      if (typeof orig === "function") {
        return function (...args: any[]) {
          const result = orig.apply(obj, args);
          if (result && typeof result === "object") {
            if (typeof result.then === "function") {
              const originalThen = result.then.bind(result);
              result.then = function (onFulfilled: any, onRejected: any) {
                if (globalForDb.__drosMathInitPromise) {
                  return globalForDb.__drosMathInitPromise.then(() => originalThen(onFulfilled, onRejected), onRejected);
                }
                return originalThen(onFulfilled, onRejected);
              };
            }
            return wrapWithInitCheck(result);
          }
          return result;
        };
      }
      return orig;
    },
  });
}

export const db = wrapWithInitCheck(dbInstance) as ReturnType<typeof drizzleNodePg>;
