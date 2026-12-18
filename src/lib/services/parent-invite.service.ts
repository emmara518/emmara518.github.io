import crypto from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { ServiceError } from "../errors";

/**
 * Parent-link invite codes.
 *
 * Until now the only credential for opening a parent account was the student's
 * guardian mobile number — anyone who knew a number could register as that
 * student's parent and read their grades. The link now also needs a code that
 * only the student can see: HMAC(studentId, secret) truncated to six digits.
 *
 * The version lives in the student's preferences, so a regenerate invalidates
 * every code that was shared before it without a schema change.
 */

let cachedSecret: string | null = null;

/**
 * The HMAC key.
 *
 * It used to require PARENT_INVITE_SECRET or SESSION_SECRET to be present and at
 * least 16 characters, and threw when they were not. Production had neither, so
 * every code lookup answered 500, the settings page swallowed the error, and
 * parent registration was impossible with no visible reason.
 *
 * A missing env secret is not a reason to break the feature: a random key is
 * generated once per install and stored in app_schema_meta, so codes work out of
 * the box and stay stable across restarts. A configured secret still wins, and
 * rotating it invalidates every code that was shared before.
 */
async function secret(): Promise<string> {
  const configured = process.env.PARENT_INVITE_SECRET || process.env.SESSION_SECRET;
  if (configured && configured.length >= 16) return configured;
  if (cachedSecret) return cachedSecret;

  const read = await db.execute(sql`select value from app_schema_meta where key = 'parent_invite_secret' limit 1`);
  const row = (read as unknown as { rows?: { value?: string }[] }).rows?.[0];
  if (row?.value && row.value.length >= 32) {
    cachedSecret = row.value;
    return cachedSecret;
  }

  const generated = crypto.randomBytes(32).toString("hex");
  await db.execute(
    sql`insert into app_schema_meta (key, value) values ('parent_invite_secret', ${generated}) on conflict (key) do nothing`,
  );
  const again = await db.execute(sql`select value from app_schema_meta where key = 'parent_invite_secret' limit 1`);
  const stored = (again as unknown as { rows?: { value?: string }[] }).rows?.[0]?.value;
  cachedSecret = stored && stored.length >= 32 ? stored : generated;
  return cachedSecret;
}

export function inviteVersionOf(preferences: unknown): number {
  const prefs = (preferences ?? {}) as Record<string, unknown>;
  const raw = prefs.guardianInviteVersion;
  return typeof raw === "number" && Number.isFinite(raw) && raw >= 0 ? Math.floor(raw) : 0;
}

/** Six digits, derived — nothing is stored, so nothing can leak from the table. */
export async function inviteCodeFor(studentId: string, version: number): Promise<string> {
  const digest = crypto
    .createHmac("sha256", await secret())
    .update(`parent-invite:${studentId}:${version}`)
    .digest();
  return String(digest.readUInt32BE(0) % 1_000_000).padStart(6, "0");
}

/** The code as the student sees it, plus how many times it was regenerated. */
export async function getStudentInvite(studentId: string) {
  const rows = await db
    .select({ id: users.id, preferences: users.preferences })
    .from(users)
    .where(eq(users.id, studentId))
    .limit(1);
  const student = rows[0];
  if (!student) throw new ServiceError(404, "NOT_FOUND", "الحساب غير موجود");
  const version = inviteVersionOf(student.preferences);
  return { code: await inviteCodeFor(student.id, version), version };
}

/** Issue a new code; every previously shared code stops working immediately. */
export async function regenerateStudentInvite(studentId: string) {
  const rows = await db
    .select({ id: users.id, preferences: users.preferences })
    .from(users)
    .where(eq(users.id, studentId))
    .limit(1);
  const student = rows[0];
  if (!student) throw new ServiceError(404, "NOT_FOUND", "الحساب غير موجود");
  const prefs = (student.preferences ?? {}) as Record<string, unknown>;
  const version = inviteVersionOf(student.preferences) + 1;
  await db
    .update(users)
    .set({ preferences: { ...prefs, guardianInviteVersion: version } })
    .where(eq(users.id, studentId));
  return { code: await inviteCodeFor(studentId, version), version };
}

function sameCode(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

/**
 * True when `code` is the current invite code of a student registered with this
 * guardian mobile. Returns the matching student ids so the caller can link them.
 */
export async function studentsMatchingInvite(
  guardianPhone: string,
  code: string,
): Promise<{ id: string; name: string }[]> {
  const students = await db
    .select({ id: users.id, name: users.name, preferences: users.preferences })
    .from(users)
    .where(and(eq(users.guardianPhone, guardianPhone), eq(users.role, "student")));
  const matches: { id: string; name: string }[] = [];
  for (const student of students) {
    if (sameCode(await inviteCodeFor(student.id, inviteVersionOf(student.preferences)), code)) {
      matches.push({ id: student.id, name: student.name });
    }
  }
  return matches;
}
