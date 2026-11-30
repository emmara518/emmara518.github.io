import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

import {
  buildSslConfig,
  safeConnectionString,
  targetIdentity,
  withConsistentReadOnlySnapshot,
} from "../../scripts/lib/db-safety.mjs";

const read = (relative: string) => fs.readFileSync(path.join(process.cwd(), relative), "utf8");

function fakeClient(overrides: Record<string, unknown> = {}) {
  const calls: string[] = [];
  return {
    calls,
    async query(sql: string) {
      calls.push(sql);
      if (sql.includes("SHOW transaction_isolation")) {
        return { rows: [{ transaction_isolation: "repeatable read" }], ...(overrides.isolation as object) };
      }
      if (sql.includes("SHOW transaction_read_only")) {
        return { rows: [{ transaction_read_only: "on" }], ...(overrides.readOnly as object) };
      }
      return { rows: [] };
    },
  };
}

describe("backup TLS policy", () => {
  it("does not use TLS for loopback hosts", () => {
    expect(buildSslConfig("postgresql://user@127.0.0.1:5432/db")).toBeUndefined();
    expect(buildSslConfig("postgresql://user@localhost:5432/db")).toBeUndefined();
  });

  it("always verifies remote certificates", () => {
    const ssl = buildSslConfig("postgresql://user@db.example.test:5432/db?sslmode=require");
    expect(ssl).toMatchObject({ rejectUnauthorized: true });
  });

  it("loads a provider CA when configured", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dros-ca-"));
    const caPath = path.join(dir, "ca.pem");
    fs.writeFileSync(caPath, "test-ca");
    const ssl = buildSslConfig("postgresql://user@db.example.test:5432/db", { PGSSLROOTCERT: caPath });
    expect(ssl).toMatchObject({ rejectUnauthorized: true, ca: "test-ca" });
  });

  it("normalizes ambiguous sslmode values to verify-full", () => {
    const normalized = safeConnectionString("postgresql://user@db.example.test:5432/db?sslmode=require");
    expect(normalized).toContain("sslmode=verify-full");
    expect(normalized).not.toContain("sslmode=require");
  });

  it("rejects insecure remote sslmode values", () => {
    expect(() => buildSslConfig("postgresql://user@db.example.test:5432/db?sslmode=no-verify")).toThrow(
      /Refusing insecure sslmode/,
    );
    expect(() => buildSslConfig("postgresql://user@db.example.test:5432/db?sslmode=disable")).toThrow(
      /Refusing insecure sslmode/,
    );
  });

  it("exposes only a host fingerprint, database and user", () => {
    const identity = targetIdentity("postgresql://neondb_owner@ep-test.neon.tech/neondb?sslmode=require");
    expect(identity.hostFingerprint).toHaveLength(16);
    expect(identity.database).toBe("neondb");
    expect(identity.user).toBe("neondb_owner");
    expect(JSON.stringify(identity)).not.toContain("secret");
  });
});

describe("consistent read-only snapshot", () => {
  it("commits on success", async () => {
    const client = fakeClient();
    const result = await withConsistentReadOnlySnapshot(client, async () => 42);
    expect(result).toBe(42);
    expect(client.calls[0]).toContain("REPEATABLE READ READ ONLY");
    expect(client.calls).toContain("COMMIT");
    expect(client.calls).not.toContain("ROLLBACK");
  });

  it("rolls back and rethrows on failure", async () => {
    const client = fakeClient();
    await expect(
      withConsistentReadOnlySnapshot(client, async () => {
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
    expect(client.calls).toContain("ROLLBACK");
    expect(client.calls).not.toContain("COMMIT");
  });

  it("refuses a snapshot with the wrong isolation level", async () => {
    const client = fakeClient({
      isolation: { rows: [{ transaction_isolation: "read committed" }] },
    });
    await expect(withConsistentReadOnlySnapshot(client, async () => 1)).rejects.toThrow(
      /not REPEATABLE READ READ ONLY/,
    );
    expect(client.calls).toContain("ROLLBACK");
  });
});

describe("backup/restore source safety", () => {
  it("never disables certificate validation in any utility script", () => {
    const files = [
      "scripts/backup-db.mjs",
      "scripts/restore-db.mjs",
      "scripts/verify-hygiene.mjs",
      "scripts/release-hygiene.mjs",
      "scripts/prune-ratelimit.mjs",
      "scripts/inspect-data.mjs",
      "scripts/inspect-candidates.mjs",
      "scripts/deactivate-smoke.mjs",
    ];
    for (const file of files) {
      const source = read(file);
      expect(source).not.toMatch(/rejectUnauthorized\s*:\s*false/);
      expect(source).toContain("buildSslConfig");
      expect(source).toContain("safeConnectionString");
    }
  });

  it("uses one consistent read-only transaction and rolls back", () => {
    const backup = read("scripts/backup-db.mjs");
    expect(backup).toContain("withConsistentReadOnlySnapshot");
    expect(backup).toContain("SENSITIVE: true");
    expect(read("scripts/lib/db-safety.mjs")).toContain("ROLLBACK");
  });

  it("requires explicit confirmation before restore", () => {
    const restore = read("scripts/restore-db.mjs");
    expect(restore).toContain("--confirm");
    expect(restore).toContain("RESTORE_CONFIRM");
    expect(restore).toContain("ROLLBACK");
  });
});
