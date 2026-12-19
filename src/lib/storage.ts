import "server-only";
import path from "node:path";
import { promises as fsp } from "node:fs";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { storedFiles } from "@/db/schema";

/**
 * Object storage for user uploads (booklets, payment proofs, community media).
 *
 * Two drivers, chosen with STORAGE_DRIVER:
 *   db    (default) - bytes live in the `stored_files` table. Works on any host,
 *                     including serverless ones where the filesystem is read-only
 *                     or thrown away between requests.
 *   disk            - bytes live under `public/` (or UPLOAD_DIR). Fast and simple
 *                     on a server with a persistent disk; uploads are lost on a
 *                     serverless host.
 *
 * Keys keep the existing `/uploads/...` shape so callers and stored rows do not change.
 */

export type StoredObject = { bytes: Buffer; mime: string };

const DRIVER = process.env.STORAGE_DRIVER === "disk" ? "disk" : "db";
/**
 * Disk uploads live OUTSIDE public/ on purpose. While they sat under public/,
 * every booklet and receipt was also readable at /uploads/<key> with no session
 * and no subscription check — the gated route below could be bypassed by
 * guessing (or reading) the path. Private directory, served only through
 * /api/v1/files/[id] and the other gated routes.
 */
const DISK_ROOT = process.env.UPLOAD_DIR || path.join(process.cwd(), "data", "uploads");

export const storageDriver = DRIVER;

function diskPath(key: string): string {
  const root = path.resolve(DISK_ROOT);
  const abs = path.normalize(path.join(root, key));
  if (!abs.startsWith(root)) throw new Error("BAD_STORAGE_KEY");
  return abs;
}

export async function putObject(key: string, bytes: Buffer, mime: string): Promise<void> {
  if (DRIVER === "disk") {
    const abs = diskPath(key);
    await fsp.mkdir(path.dirname(abs), { recursive: true });
    await fsp.writeFile(abs, bytes);
    return;
  }
  await db
    .insert(storedFiles)
    .values({ key, mime, sizeBytes: bytes.byteLength, data: bytes })
    .onConflictDoUpdate({
      target: storedFiles.key,
      set: { mime, sizeBytes: bytes.byteLength, data: bytes },
    });
}

export async function getObject(key: string): Promise<StoredObject | null> {
  if (DRIVER === "disk") {
    try {
      const abs = diskPath(key);
      const bytes = await fsp.readFile(abs);
      return { bytes, mime: mimeFromKey(abs) };
    } catch {
      return null;
    }
  }
  try {
    const rows = await db.select().from(storedFiles).where(eq(storedFiles.key, key)).limit(1);
    const row = rows[0];
    if (!row) return null;
    return { bytes: Buffer.from(row.data as unknown as Uint8Array), mime: row.mime };
  } catch {
    return null;
  }
}

/**
 * True when the object's bytes are actually stored. The catalog can list a file
 * row whose bytes were never uploaded, and the gated route answered that with a
 * JSON 404 the student could not read — so the screen asks this before it draws
 * a download link.
 */
export async function hasObject(key: string): Promise<boolean> {
  if (!key || !key.startsWith("/uploads/")) return false;
  if (DRIVER === "disk") {
    try {
      await fsp.access(diskPath(key));
      return true;
    } catch {
      return false;
    }
  }
  try {
    const rows = await db.select({ key: storedFiles.key }).from(storedFiles).where(eq(storedFiles.key, key)).limit(1);
    return rows.length > 0;
  } catch {
    return false;
  }
}

export async function deleteObject(key: string): Promise<void> {
  if (DRIVER === "disk") {
    try {
      await fsp.unlink(diskPath(key));
    } catch {
      /* already gone */
    }
    return;
  }
  await db.delete(storedFiles).where(eq(storedFiles.key, key));
}

const EXT_MIME: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".pdf": "application/pdf",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xls": "application/vnd.ms-excel",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".zip": "application/zip",
};

export function mimeFromKey(key: string): string {
  return EXT_MIME[path.extname(key).toLowerCase()] ?? "application/octet-stream";
}
