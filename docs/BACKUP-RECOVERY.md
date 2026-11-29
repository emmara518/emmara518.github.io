# DROS MATH — Backup & Recovery

## Provider

External PostgreSQL via `DATABASE_URL`. Local development uses embedded PGlite and does not use these scripts.

## Safety rules

- **TLS is mandatory for remote databases.** `rejectUnauthorized` is always `true`.
- A provider CA can be supplied with `PGSSLROOTCERT` or `DATABASE_SSL_CA` (path to a PEM file).
- Insecure modes (`sslmode=disable`, `no-verify`, `allow`, `prefer`) are rejected for remote hosts.
- The connection string, password and token are never printed.
- Backup artifacts contain **student and financial data**. They are written with owner-only permissions and must never be committed, pasted into chat, or shared.
- Backups are read-only and use **one `REPEATABLE READ READ ONLY` transaction** so every table is read from the same snapshot.
- Any backup failure triggers `ROLLBACK`.
- Restore is **manual only** and requires both `--confirm` and `RESTORE_CONFIRM=YES`. Nothing restores automatically.

## Backup

```bash
# DATABASE_URL must be supplied by the environment (never hard-code it)
npm run db:backup
# optional:
BACKUP_DIR=backups node scripts/backup-db.mjs
```

Output:

- `backups/dros-math-backup-<timestamp>.json`
- `backups/<artifact>.sha256`
- console: target fingerprint, table row counts, SHA-256 — no rows or credentials

The artifact is marked `"sensitive": true`, `"transaction": "REPEATABLE READ READ ONLY"` and records only a host fingerprint plus database/user labels.

### Integrity verification

```bash
sha256sum -c backups/<artifact>.json.sha256
# Windows:
Get-FileHash backups\<artifact>.json -Algorithm SHA256
```

## Restore (manual, destructive-capable)

```bash
RESTORE_CONFIRM=YES node scripts/restore-db.mjs backups/<artifact>.json --confirm
```

- Verifies the SHA-256 checksum first; aborts on mismatch or missing checksum.
- Requires an artifact marked `sensitive: true`.
- Prints only the target fingerprint and row counts.
- Upserts by primary key; does **not** truncate or delete newer rows.
- Wraps all writes in one transaction and rolls back on any failure.
- For a full point-in-time restore, truncate tables manually in FK-safe order first (see `src/db/schema-order.json`), then run the restore.

## Provider-native snapshots

Prefer a provider-native Neon snapshot/PITR when the owner has Neon access and the snapshot can be independently verified. The logical backup is the fallback when provider-native snapshots are unavailable. A provider snapshot must record the Neon project/branch identity, timestamp, and restore verification; do not infer it from an environment-variable name.

## UAT / Production boundary

- UAT and Production must be different hosts. Verify the host fingerprint and database/user identity before any backup or migration.
- Never infer UAT from a variable name alone; compare `DATABASE_URL` against the explicit `UAT_*` values.
- Do not run restore against Production without an owner-approved maintenance plan and a second independent verification.

## Migration safety

- Migrations live in `drizzle/` (versioned snapshots in `drizzle/meta/`).
- Boot-time `SCHEMA_SQL` is idempotent (`CREATE TABLE IF NOT EXISTS`) and, in production, **never seeds** — see `src/db/index.ts` production guard.
- Apply migrations to isolated UAT first, with a verified snapshot and a pre-migration report. Production migrations require a separate owner-approved window and backup.
