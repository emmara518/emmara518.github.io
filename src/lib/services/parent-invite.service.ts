import crypto from "node:crypto";
import { and, eq } from "drizzle-orm";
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

function secret(): string {
  const value = process.env.PARENT_INVITE_SECRET || process.env.SESSION_SECRET;
  if (!value || value.length < 16) {
    throw new ServiceError(500, "INVITE_SECRET_MISSING", "إعداد الخادم ناقص — تواصل مع الإدارة");
  }
  return value;
}

export function inviteVersionOf(preferences: unknown): number {
  const prefs = (preferences ?? {}) as Record<string, unknown>;
  const raw = prefs.guardianInviteVersion;
  return typeof raw === "number" && Number.isFinite(raw) && raw >= 0 ? Math.floor(raw) : 0;
}

/** Six digits, derived — nothing is stored, so nothing can leak from the table. */
export function inviteCodeFor(studentId: string, version: number): string {
  const digest = crypto
    .createHmac("sha256", secret())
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
  return { code: inviteCodeFor(student.id, version), version };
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
  return { code: inviteCodeFor(studentId, version), version };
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
  return students
    .filter((s) => sameCode(inviteCodeFor(s.id, inviteVersionOf(s.preferences)), code))
    .map((s) => ({ id: s.id, name: s.name }));
}
