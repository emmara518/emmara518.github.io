#!/usr/bin/env node
/**
 * Integration check with the installed `pg` driver:
 *  - normalize sslmode=require to verify-full;
 *  - use explicit TLS with rejectUnauthorized: true;
 *  - connect and run a read-only query;
 *  - prove insecure sslmode values are refused before connect.
 *
 * Usage: node --env-file=<uat.env> scripts/postgres-tls-validation.mjs
 */
import pg from "pg";
import { buildSslConfig, safeConnectionString, targetIdentity } from "./lib/db-safety.mjs";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set — refusing to run.");
  process.exit(1);
}

const normalized = safeConnectionString(url);
const ssl = buildSslConfig(url);
const identity = targetIdentity(url);
const report = {
  target: identity,
  originalSslmode: new URL(url).searchParams.get("sslmode") ?? null,
  normalizedSslmode: new URL(normalized).searchParams.get("sslmode") ?? null,
  sslConfig: {
    present: Boolean(ssl),
    rejectUnauthorized: ssl?.rejectUnauthorized ?? null,
    hasCustomCa: Boolean(ssl?.ca),
  },
  insecureModesRejected: {},
  connection: null,
};

for (const mode of ["disable", "no-verify", "allow", "prefer"]) {
  const candidate = new URL(url);
  candidate.searchParams.set("sslmode", mode);
  try {
    buildSslConfig(candidate.toString());
    report.insecureModesRejected[mode] = false;
  } catch {
    report.insecureModesRejected[mode] = true;
  }
}

const client = new pg.Client({
  connectionString: normalized,
  ssl,
  application_name: "dros-postgres-tls-validation",
});
try {
  await client.connect();
  const sslState = await client.query(
    `SELECT ssl, version, cipher, bits FROM pg_stat_ssl WHERE pid = pg_backend_pid()`,
  );
  const ping = await client.query("SELECT 1 AS ok, current_database() AS database, current_user AS username");
  const stream = client.connection?.stream;
  report.connection = {
    ok: ping.rows[0]?.ok === 1,
    clientSocketEncrypted: stream?.encrypted === true,
    clientTlsProtocol: stream?.getProtocol?.() ?? null,
    serverReportedSsl: sslState.rows[0]?.ssl ?? null,
    serverTlsVersion: sslState.rows[0]?.version ?? null,
    serverCipher: sslState.rows[0]?.cipher ?? null,
    database: ping.rows[0]?.database,
    username: ping.rows[0]?.username,
    note:
      "Neon pooler may report pg_stat_ssl.ssl=false because TLS terminates at the pooler; clientSocketEncrypted is the authoritative client-side check.",
  };
  report.pass =
    Boolean(ssl) &&
    ssl.rejectUnauthorized === true &&
    report.connection.ok &&
    report.connection.clientSocketEncrypted === true &&
    Object.values(report.insecureModesRejected).every(Boolean);
} catch (error) {
  report.error = String(error.message).replace(/postgres(?:ql)?:\/\/\S+/gi, "[redacted]");
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
  console.log(JSON.stringify(report, null, 2));
}
