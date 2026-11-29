import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { SCHEMA_SQL } from "@/db/init-sql";

let db: PGlite;

const migrationSql = fs.readFileSync(
  path.join(process.cwd(), "drizzle/0006_closure_integrity.sql"),
  "utf8",
);
const migrationStatements = migrationSql
  .split("--> statement-breakpoint")
  .map((s) => s.trim())
  .filter(Boolean);

async function applyMigration() {
  for (const statement of migrationStatements) {
    await db.exec(statement);
  }
}

async function insertInvite(input: {
  email: string;
  token: string;
  createdAt: string;
  expiresAt: string;
  consumedAt?: string | null;
  revokedAt?: string | null;
  createdBy?: string | null;
}) {
  await db.query(
    `INSERT INTO "student_invitations"
      ("email","name","token_hash","expires_at","created_at","consumed_at","revoked_at","created_by")
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [
      input.email,
      "Test",
      input.token,
      input.expiresAt,
      input.createdAt,
      input.consumedAt ?? null,
      input.revokedAt ?? null,
      input.createdBy ?? null,
    ],
  );
}

async function liveRows(email: string) {
  const res = await db.query<{ id: string; token_hash: string }>(
    `SELECT id, token_hash FROM "student_invitations"
     WHERE email = $1 AND consumed_at IS NULL AND revoked_at IS NULL
     ORDER BY created_at DESC`,
    [email],
  );
  return res.rows;
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(SCHEMA_SQL);
  // Recreate the pre-0006 state: the boot schema currently contains the new
  // index, but the migration must be tested against legacy duplicate rows.
  await db.exec(`DROP INDEX IF EXISTS "student_invitations_pending_email_unique"`);
}, 60_000);

beforeEach(async () => {
  // Each scenario starts from the pre-0006 state so duplicate rows can be
  // inserted again; the migration itself re-creates the index.
  await db.exec(`DROP INDEX IF EXISTS "student_invitations_pending_email_unique"`);
});

afterAll(async () => {
  await db.close();
});

describe("migration 0006 invitation cleanup", () => {
  it("keeps the newest valid invitation and revokes older valid + expired duplicates", async () => {
    const email = "multi-valid@test.local";
    await insertInvite({ email, token: "mv-old", createdAt: "2026-01-01T00:00:00Z", expiresAt: "2030-01-01T00:00:00Z" });
    await insertInvite({ email, token: "mv-new", createdAt: "2026-02-01T00:00:00Z", expiresAt: "2030-01-01T00:00:00Z" });
    await insertInvite({ email, token: "mv-expired", createdAt: "2026-03-01T00:00:00Z", expiresAt: "2025-01-01T00:00:00Z" });

    await applyMigration();

    const live = await liveRows(email);
    expect(live).toHaveLength(1);
    expect(live[0].token_hash).toBe("mv-new");
    const all = await db.query<{ token_hash: string; revoked_at: Date | null }>(
      `SELECT token_hash, revoked_at FROM "student_invitations" WHERE email = $1`,
      [email],
    );
    expect(all.rows.find((r) => r.token_hash === "mv-old")?.revoked_at).not.toBeNull();
    expect(all.rows.find((r) => r.token_hash === "mv-expired")?.revoked_at).not.toBeNull();
  });

  it("preserves a valid older invitation when a newer duplicate is expired", async () => {
    const email = "valid-vs-expired@test.local";
    await insertInvite({ email, token: "ve-valid", createdAt: "2026-01-01T00:00:00Z", expiresAt: "2030-01-01T00:00:00Z" });
    await insertInvite({ email, token: "ve-expired", createdAt: "2026-02-01T00:00:00Z", expiresAt: "2025-01-01T00:00:00Z" });

    await applyMigration();

    const live = await liveRows(email);
    expect(live).toHaveLength(1);
    expect(live[0].token_hash).toBe("ve-valid");
    const expired = await db.query<{ revoked_at: Date | null }>(
      `SELECT revoked_at FROM "student_invitations" WHERE token_hash = 've-expired'`,
    );
    expect(expired.rows[0].revoked_at).not.toBeNull();
  });

  it("keeps one deterministic row when all live invitations are expired", async () => {
    const email = "all-expired@test.local";
    await insertInvite({ email, token: "ae-old", createdAt: "2026-01-01T00:00:00Z", expiresAt: "2025-01-01T00:00:00Z" });
    await insertInvite({ email, token: "ae-new", createdAt: "2026-02-01T00:00:00Z", expiresAt: "2025-02-01T00:00:00Z" });

    await applyMigration();

    const live = await liveRows(email);
    expect(live).toHaveLength(1);
    expect(live[0].token_hash).toBe("ae-new");
  });

  it("does not touch consumed or revoked invitations", async () => {
    const email = "stateful@test.local";
    await insertInvite({
      email,
      token: "st-consumed",
      createdAt: "2026-01-01T00:00:00Z",
      expiresAt: "2030-01-01T00:00:00Z",
      consumedAt: "2026-01-02T00:00:00Z",
    });
    await insertInvite({
      email,
      token: "st-revoked",
      createdAt: "2026-01-03T00:00:00Z",
      expiresAt: "2030-01-01T00:00:00Z",
      revokedAt: "2026-01-04T00:00:00Z",
    });
    await insertInvite({ email, token: "st-live", createdAt: "2026-01-05T00:00:00Z", expiresAt: "2030-01-01T00:00:00Z" });

    await applyMigration();

    const rows = await db.query<{ token_hash: string; consumed_at: Date | null; revoked_at: Date | null }>(
      `SELECT token_hash, consumed_at, revoked_at FROM "student_invitations" WHERE email = $1 ORDER BY token_hash`,
      [email],
    );
    expect(rows.rows.find((r) => r.token_hash === "st-consumed")?.consumed_at).not.toBeNull();
    expect(rows.rows.find((r) => r.token_hash === "st-consumed")?.revoked_at).toBeNull();
    expect(rows.rows.find((r) => r.token_hash === "st-revoked")?.revoked_at).not.toBeNull();
    expect(rows.rows.find((r) => r.token_hash === "st-live")?.revoked_at).toBeNull();
  });

  it("enforces one live invitation under concurrent creation after migration", async () => {
    await applyMigration();
    const email = "concurrent@test.local";
    const insert = (token: string) =>
      db.query(
        `INSERT INTO "student_invitations" ("email","name","token_hash","expires_at")
         VALUES ($1,'Concurrent',$2,'2030-01-01T00:00:00Z')`,
        [email, token],
      );
    const results = await Promise.allSettled([insert("cc-a"), insert("cc-b")]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect(rejected.reason?.code ?? rejected.reason?.cause?.code).toBe("23505");
    expect(await liveRows(email)).toHaveLength(1);
  });

  it("reconciles created_by to exactly one SET NULL foreign key and enforces it", async () => {
    await applyMigration();
    const fk = await db.query<{ n: number; delete_action: string }>(
      `SELECT count(*)::int AS n,
              max(confdeltype)::text AS delete_action
       FROM pg_constraint
       WHERE conrelid = 'student_invitations'::regclass
         AND contype = 'f'
         AND pg_get_constraintdef(oid) LIKE '%created_by%'`,
    );
    expect(fk.rows[0].n).toBe(1);
    expect(fk.rows[0].delete_action).toBe("n"); // SET NULL

    const user = await db.query<{ id: string }>(
      `INSERT INTO "users" ("email","password_hash","name") VALUES ('fk-user@test.local','x','FK User') RETURNING id`,
    );
    await insertInvite({
      email: "fk-invite@test.local",
      token: "fk-token",
      createdAt: "2026-01-01T00:00:00Z",
      expiresAt: "2030-01-01T00:00:00Z",
      createdBy: user.rows[0].id,
    });
    await db.query(`DELETE FROM "users" WHERE id = $1`, [user.rows[0].id]);
    const after = await db.query<{ created_by: string | null }>(
      `SELECT created_by FROM "student_invitations" WHERE token_hash = 'fk-token'`,
    );
    expect(after.rows[0].created_by).toBeNull();
  });

  it("adds the assistant enum value, canonical tables and unique indexes", async () => {
    await applyMigration();
    const enumValue = await db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM pg_enum e
       JOIN pg_type t ON t.oid = e.enumtypid
       WHERE t.typname = 'user_role' AND e.enumlabel = 'assistant'`,
    );
    expect(enumValue.rows[0].n).toBe(1);

    const tables = await db.query<{ tablename: string }>(
      `SELECT tablename FROM pg_tables WHERE schemaname='public'
       AND tablename IN ('assistant_permissions','community_post_likes') ORDER BY tablename`,
    );
    expect(tables.rows.map((r) => r.tablename)).toEqual(["assistant_permissions", "community_post_likes"]);

    const indexes = await db.query<{ indexname: string }>(
      `SELECT indexname FROM pg_indexes WHERE schemaname='public'
       AND indexname IN ('community_post_likes_unique','student_invitations_pending_email_unique')
       ORDER BY indexname`,
    );
    expect(indexes.rows.map((r) => r.indexname)).toEqual([
      "community_post_likes_unique",
      "student_invitations_pending_email_unique",
    ]);
  });

  it("is idempotent when applied twice", async () => {
    await applyMigration();
    await applyMigration();
    const fk = await db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM pg_constraint
       WHERE conrelid = 'student_invitations'::regclass
         AND contype = 'f'
         AND pg_get_constraintdef(oid) LIKE '%created_by%'`,
    );
    expect(fk.rows[0].n).toBe(1);
    const live = await liveRows("valid-vs-expired@test.local");
    expect(live).toHaveLength(1);
    expect(live[0].token_hash).toBe("ve-valid");
  });
});
