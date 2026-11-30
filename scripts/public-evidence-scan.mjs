#!/usr/bin/env node
/**
 * Read-only public-repository sensitive-data scan.
 * Scans tracked text files and the public evidence directory. Output is
 * redacted; it never prints a matched secret.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const patterns = [
  { label: "private-key", re: /-----BEGIN (?:RSA |OPENSSH |EC |DSA )?PRIVATE KEY-----/ },
  { label: "aws-access-key", re: /\bAKIA[0-9A-Z]{16}\b/ },
  { label: "stripe-live-key", re: /\bsk_live_[A-Za-z0-9]{16,}\b/ },
  { label: "stripe-test-key", re: /\bsk_test_[A-Za-z0-9]{16,}\b/ },
  { label: "github-token", re: /\bgh[pousr]_[A-Za-z0-9]{20,}\b/ },
  { label: "slack-token", re: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/ },
  { label: "database-url-with-password", re: /postgres(?:ql)?:\/\/[^\s"'`]+:[^\s"'`]+@/ },
  { label: "database-url-env", re: /\bDATABASE_URL=postgres/ },
  { label: "session-cookie", re: /\bdros_session=[A-Za-z0-9._-]{10,}\b/ },
  { label: "neon-api-key", re: /\bNEON_API_KEY=[A-Za-z0-9._-]{8,}\b/ },
  { label: "pg-password-env", re: /\b(?:UAT_)?PGPASSWORD=[^\s"'`]{4,}\b/ },
];

const tracked = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" })
  .split("\0")
  .filter(Boolean);

const findings = [];
const byLabel = {};
const evidenceDir = path.join(process.cwd(), "FINAL_AUDIT_CLOSURE", "EVIDENCE");
const evidenceFiles = fs.existsSync(evidenceDir)
  ? fs.readdirSync(evidenceDir).filter((name) => /\.(txt|json|md)$/i.test(name)).map((name) => path.join(evidenceDir, name))
  : [];
const files = [...new Set([...tracked, ...evidenceFiles])];

const selfSkip = new Set([
  "scripts/public-evidence-scan.mjs",
  "FINAL_AUDIT_CLOSURE/EVIDENCE/public-evidence-scan.txt",
]);

for (const file of files) {
  const normalized = file.replace(/\\/g, "/");
  if (selfSkip.has(normalized)) continue;
  let text;
  try {
    const stat = fs.statSync(file);
    if (!stat.isFile() || stat.size > 2_000_000) continue;
    const buf = fs.readFileSync(file);
    if (buf.includes(0)) continue;
    text = buf.toString("utf8");
  } catch {
    continue;
  }
  const lines = text.split(/\r?\n/);
  for (const { label, re } of patterns) {
    for (let i = 0; i < lines.length; i += 1) {
      if (re.test(lines[i])) {
        findings.push({ label, file: file.replace(/\\/g, "/"), line: i + 1 });
        byLabel[label] = (byLabel[label] ?? 0) + 1;
      }
    }
  }
}

// Public evidence-specific identifiers (no raw values in output).
const identifierChecks = [];
for (const file of evidenceFiles) {
  const text = fs.readFileSync(file, "utf8");
  const uuids = [...text.matchAll(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g)].length;
  const emails = [...text.matchAll(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g)].length;
  const phones = [...text.matchAll(/\b01[0-9]{9}\b/g)].length;
  if (uuids || emails || phones) {
    identifierChecks.push({ file: path.basename(file), uuids, emails, phones });
  }
}

const highRisk = ["private-key", "aws-access-key", "stripe-live-key", "github-token", "slack-token"].some(
  (label) => byLabel[label] > 0,
);

console.log(
  JSON.stringify(
    {
      capturedAt: new Date().toISOString(),
      scope: "git tracked text files + FINAL_AUDIT_CLOSURE/EVIDENCE",
      filesScanned: files.length,
      findings,
      countsByLabel: byLabel,
      publicEvidenceIdentifierChecks: identifierChecks,
      highRisk,
      result: highRisk ? "FAIL — high-risk credential pattern found" : "PASS — no high-risk credentials",
      note: "Matches are reported by file/line/label only; raw values are never printed.",
    },
    null,
    2,
  ),
);
if (highRisk) process.exit(2);
