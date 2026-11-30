import crypto from "node:crypto";
import fs from "node:fs";

/**
 * Shared database safety helpers for the backup/restore utilities.
 *
 * Rules:
 *  - never disable TLS certificate validation;
 *  - support a provider CA through PGSSLROOTCERT / DATABASE_SSL_CA;
 *  - expose only a host fingerprint + database/user labels, never a URL;
 *  - keep a logical backup inside one REPEATABLE READ READ ONLY transaction.
 */

export function isLocalHost(hostname) {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}

export function buildSslConfig(connectionString, env = process.env) {
  const url = new URL(connectionString);
  const sslmode = url.searchParams.get("sslmode");

  if (isLocalHost(url.hostname)) {
    return undefined;
  }

  if (sslmode === "disable" || sslmode === "no-verify" || sslmode === "allow" || sslmode === "prefer") {
    throw new Error(
      `Refusing insecure sslmode="${sslmode}" for a remote database; use require/verify-full with a trusted CA.`,
    );
  }

  const caPath = env.PGSSLROOTCERT || env.DATABASE_SSL_CA;
  const ca = caPath ? fs.readFileSync(caPath, "utf8") : undefined;
  return {
    rejectUnauthorized: true,
    ...(ca ? { ca } : {}),
  };
}

/**
 * Normalize an ambiguous libpq SSL mode to explicit verify-full. The caller
 * still supplies an explicit `ssl` object with `rejectUnauthorized: true`;
 * this only removes the pg driver's legacy alias warning.
 */
export function safeConnectionString(connectionString) {
  const url = new URL(connectionString);
  const mode = url.searchParams.get("sslmode");
  if (mode === "require" || mode === "prefer" || mode === "verify-ca") {
    url.searchParams.set("sslmode", "verify-full");
  }
  return url.toString();
}

export function targetIdentity(connectionString) {
  const url = new URL(connectionString);
  const hostFingerprint = crypto
    .createHash("sha256")
    .update(url.hostname)
    .digest("hex")
    .slice(0, 16);
  return {
    hostFingerprint,
    hostIsNeon: /\.neon\.tech$/i.test(url.hostname),
    database: url.pathname.replace(/^\//, "") || "(default)",
    user: decodeURIComponent(url.username || "(unknown)"),
    port: url.port || "5432",
    sslmode: url.searchParams.get("sslmode") || "(driver-default)",
  };
}

export function redactError(error) {
  const message = error instanceof Error ? error.message : String(error);
  return message.replace(/postgres(?:ql)?:\/\/\S+/gi, "[redacted-connection-string]");
}

/**
 * Run `fn` inside one consistent, read-only snapshot.
 * COMMIT on success; ROLLBACK on any failure before rethrowing.
 */
export async function withConsistentReadOnlySnapshot(client, fn) {
  await client.query("BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
  try {
    const isolation = await client.query("SHOW transaction_isolation");
    const readOnly = await client.query("SHOW transaction_read_only");
    const isolationValue = isolation.rows?.[0]?.transaction_isolation;
    const readOnlyValue = readOnly.rows?.[0]?.transaction_read_only;
    if (isolationValue !== "repeatable read" || readOnlyValue !== "on") {
      throw new Error(
        `Snapshot is not REPEATABLE READ READ ONLY (isolation=${isolationValue}, read_only=${readOnlyValue}).`,
      );
    }
    const result = await fn();
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // Preserve the original failure; the connection will be closed by caller.
    }
    throw error;
  }
}
