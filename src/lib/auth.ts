import crypto from "node:crypto";
import type { ScryptOptions } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { and, eq, gt, lt } from "drizzle-orm";
import { db } from "@/db";
import { sessions, users } from "@/db/schema";
import type { Role } from "./rbac";

/**
 * Authentication — server-side sessions only.
 * Passwords: bcrypt(12). Sessions: opaque 256-bit token in httpOnly cookie,
 * hashed-metadata row in DB with expiry. No third-party auth dependency.
 * Single-active-session policy: a new login revokes the user's previous sessions.
 */

/** The single master admin account (see db/seed.ts). */
export const MASTER_ADMIN_EMAIL = "admin";

export const SESSION_COOKIE = "dros_session";
const SESSION_TTL_DAYS = 30;

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
  avatarUrl: string | null;
  /** True while the account still carries an admin-issued temporary password. */
  mustChangePassword?: boolean;
};

/* ── Password hashing ─────────────────────────────────────────────────────
   scrypt from node:crypto is native C++ — bcryptjs is pure JavaScript and
   burned ~400ms of CPU per login on a single vCPU, which capped the whole
   platform at roughly five logins per second.

   Stored format: scrypt$N$r$p$saltB64$keyB64 (self-describing, so the cost can
   be raised later without a migration). Legacy bcrypt hashes ($2a$/$2b$) still
   verify, and are re-hashed to scrypt on the next successful login. */
const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;
const SCRYPT_MAXMEM = 64 * 1024 * 1024;

function scryptAsync(
  password: string,
  salt: Buffer,
  keylen: number,
  options: ScryptOptions,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, keylen, options, (error, derivedKey) => {
      if (error) reject(error);
      else resolve(derivedKey);
    });
  });
}

export function isLegacyPasswordHash(hash: string): boolean {
  return !hash.startsWith("scrypt$");
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16);
  const key = await scryptAsync(password, salt, SCRYPT_KEYLEN, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
    maxmem: SCRYPT_MAXMEM,
  });
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  // Legacy bcrypt hash — verified with bcryptjs until it is upgraded below.
  if (isLegacyPasswordHash(hash)) return bcrypt.compare(password, hash);

  const parts = hash.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const [, n, r, p, saltB64, keyB64] = parts;
  const expected = Buffer.from(keyB64, "base64");
  try {
    const key = await scryptAsync(password, Buffer.from(saltB64, "base64"), expected.length, {
      N: Number(n),
      r: Number(r),
      p: Number(p),
      maxmem: SCRYPT_MAXMEM,
    });
    return key.length === expected.length && crypto.timingSafeEqual(key, expected);
  } catch (err) {
    console.warn("[auth] scrypt verification failed:", err);
    return false;
  }
}

/**
 * Upgrades a legacy bcrypt hash in place after a successful login, so no
 * account is ever locked out and no password reset is needed.
 */
export async function rehashPasswordIfLegacy(
  userId: string,
  password: string,
  storedHash: string,
): Promise<void> {
  if (!isLegacyPasswordHash(storedHash)) return;
  try {
    const hashed = await hashPassword(password);
    await db.update(users).set({ passwordHash: hashed }).where(eq(users.id, userId));
  } catch (err) {
    console.warn("[auth] password rehash failed:", err);
  }
}

export async function createSession(userId: string, userAgent?: string | null): Promise<void> {
  // Multiple sessions are allowed on purpose. The old single-active-session
  // rule deleted every other session on each login, so signing in on a phone
  // (or a second admin tab) silently killed the desktop session: every later
  // save came back 401 "منطقة إدارية" with no explanation.
  //
  // Expired rows are harmless — getSessionUser already filters on expiresAt —
  // so this sweep is housekeeping, not a per-login cost. Doing it on every
  // login added a third database round trip (~30-50ms) to the hottest path in
  // the product. One login in fifty sweeps instead.
  if (Math.random() < 0.02) {
    await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
  }
  const token = crypto.randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
  await db.insert(sessions).values({ token, userId, expiresAt, userAgent: userAgent ?? null });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession(): Promise<void> {
  try {
    const store = await cookies();
    const token = store.get(SESSION_COOKIE)?.value;
    if (token) {
      await db.delete(sessions).where(eq(sessions.token, token));
    }
    store.delete(SESSION_COOKIE);
  } catch (err) {
    console.warn("[auth] destroySession error:", err);
  }
}

// One session lookup per request, however many times a page, its layout and its
// services ask for the current user. Without this memo the same row is fetched
// two or three times per HTML request (each ~30-50ms of round trip).
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  try {
    const store = await cookies();
    const token = store.get(SESSION_COOKIE)?.value;
    if (!token) return null;
    const rows = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        avatarUrl: users.avatarUrl,
        mustChangePassword: users.mustChangePassword,
      })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(and(eq(sessions.token, token), gt(sessions.expiresAt, new Date()), eq(users.isActive, true)))
      .limit(1);
    return rows[0] ?? null;
  } catch (err) {
    console.warn("[auth] getSessionUser error:", err);
    return null;
  }
});

/** For API handlers: user or null. Handlers emit 401/403 via http.ts helpers. */
export async function requireApiUser(
  roles?: readonly Role[],
  options: { allowPasswordChange?: boolean } = {},
): Promise<{ user: SessionUser } | { status: 401 | 403 | 428 }> {
  const user = await getSessionUser();
  if (!user) return { status: 401 };
  if (roles && !roles.includes(user.role)) return { status: 403 };
  /* An account holding a temporary password can do exactly one thing: change it.
     Enforced here for every endpoint instead of trusting the UI to redirect. */
  if (user.mustChangePassword && !options.allowPasswordChange) return { status: 428 };
  return { user };
}
