import crypto from "node:crypto";
import { and, desc, eq, ne, or } from "drizzle-orm";
import { db } from "@/db";
import { passwordResetRequests, sessions, users } from "@/db/schema";
import { ServiceError } from "../errors";
import { hashPassword, verifyPassword } from "../auth";

/**
 * Password recovery without an email provider.
 *
 * The project has no mail sender wired in (only unused env placeholders), so a
 * student who forgot their password had no way back in at all. The reset is
 * admin-approved instead: the student files a request, an admin issues a
 * temporary password that is shown once, and the student must replace it before
 * doing anything else. A real provider can later fill the same request row and
 * the same reset screen, so this is not throwaway work.
 */

const TEMP_TTL_MS = 24 * 60 * 60 * 1000;

/** A temporary password an admin can read over the phone: no look-alike glyphs. */
function generateTempPassword(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(10);
  let out = "";
  for (const byte of bytes) out += alphabet[byte % alphabet.length];
  return `${out.slice(0, 5)}-${out.slice(5)}`;
}

export type ResetRequestRow = {
  id: string;
  identifier: string;
  status: string;
  studentName: string | null;
  studentEmail: string | null;
  createdAt: Date;
  tempExpiresAt: Date | null;
  deliveredAt: Date | null;
};

/**
 * Files a request. The answer is identical whether or not the identifier matches
 * an account: a public form must not reveal which emails are registered.
 */
export async function requestPasswordReset(identifier: string) {
  const value = identifier.trim().toLowerCase();
  if (value.length < 4) throw new ServiceError(422, "INVALID_IDENTIFIER", "اكتب الإيميل أو رقم الموبايل");

  const matches = await db
    .select({ id: users.id })
    .from(users)
    .where(or(eq(users.email, value), eq(users.phone, value)))
    .limit(1);

  await db.insert(passwordResetRequests).values({
    identifier: value,
    userId: matches[0]?.id ?? null,
    status: "pending",
  });

  return { received: true };
}

export async function listPasswordResetRequests(limit = 50): Promise<ResetRequestRow[]> {
  const rows = await db
    .select({
      id: passwordResetRequests.id,
      identifier: passwordResetRequests.identifier,
      status: passwordResetRequests.status,
      createdAt: passwordResetRequests.createdAt,
      tempExpiresAt: passwordResetRequests.tempExpiresAt,
      deliveredAt: passwordResetRequests.deliveredAt,
      studentName: users.name,
      studentEmail: users.email,
    })
    .from(passwordResetRequests)
    .leftJoin(users, eq(users.id, passwordResetRequests.userId))
    .orderBy(desc(passwordResetRequests.createdAt))
    .limit(limit);
  return rows;
}

/**
 * Issues a temporary password for a request and forces the account to change it.
 * The plaintext is returned once, to the admin who asked; only the hash is stored.
 */
export async function issueTemporaryPassword(requestId: string) {
  const rows = await db
    .select({
      id: passwordResetRequests.id,
      userId: passwordResetRequests.userId,
      status: passwordResetRequests.status,
      email: users.email,
      name: users.name,
    })
    .from(passwordResetRequests)
    .leftJoin(users, eq(users.id, passwordResetRequests.userId))
    .where(eq(passwordResetRequests.id, requestId))
    .limit(1);
  const request = rows[0];
  if (!request) throw new ServiceError(404, "REQUEST_NOT_FOUND", "الطلب غير موجود");
  if (!request.userId) {
    throw new ServiceError(422, "NO_ACCOUNT", "مفيش حساب مطابق للبيانات دي — تأكد من الإيميل أو الموبايل");
  }

  const tempPassword = generateTempPassword();
  const tempHash = await hashPassword(tempPassword);
  const expiresAt = new Date(Date.now() + TEMP_TTL_MS);

  await db
    .update(users)
    .set({ passwordHash: tempHash, mustChangePassword: true })
    .where(eq(users.id, request.userId));
  await db
    .update(passwordResetRequests)
    .set({ status: "issued", tempHash, tempExpiresAt: expiresAt })
    .where(eq(passwordResetRequests.id, requestId));

  return { tempPassword, expiresAt, email: request.email, name: request.name };
}

export async function markResetDelivered(requestId: string) {
  const rows = await db
    .select({ id: passwordResetRequests.id })
    .from(passwordResetRequests)
    .where(eq(passwordResetRequests.id, requestId))
    .limit(1);
  if (!rows[0]) throw new ServiceError(404, "REQUEST_NOT_FOUND", "الطلب غير موجود");
  await db
    .update(passwordResetRequests)
    .set({ status: "delivered", deliveredAt: new Date() })
    .where(eq(passwordResetRequests.id, requestId));
  return { delivered: true };
}

/** The student replaces the temporary password (or any password) with their own. */
export async function changeOwnPassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
  keepToken?: string | null,
) {
  if (newPassword.length < 8) {
    throw new ServiceError(422, "WEAK_PASSWORD", "كلمة السر الجديدة لازم ٨ حروف على الأقل");
  }
  if (newPassword === currentPassword) {
    throw new ServiceError(422, "SAME_PASSWORD", "اختار كلمة سر مختلفة عن الحالية");
  }
  const rows = await db
    .select({ id: users.id, passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  const user = rows[0];
  if (!user) throw new ServiceError(404, "NOT_FOUND", "الحساب غير موجود");
  if (!(await verifyPassword(currentPassword, user.passwordHash))) {
    throw new ServiceError(403, "BAD_CURRENT_PASSWORD", "كلمة السر الحالية غير صحيحة");
  }

  const hash = await hashPassword(newPassword);
  await db.update(users).set({ passwordHash: hash, mustChangePassword: false }).where(eq(users.id, userId));
  /* A new password must end every other session: leaving the old ones alive
     meant a leaked temporary password kept working everywhere it was already
     signed in, and an admin who rotated their password still had strangers
     holding valid sessions. The browser that made the change stays signed in. */
  if (keepToken) {
    await db.delete(sessions).where(and(eq(sessions.userId, userId), ne(sessions.token, keepToken)));
  } else {
    await db.delete(sessions).where(eq(sessions.userId, userId));
  }

  /* Close the request that produced the temporary password, if any. */
  await db
    .update(passwordResetRequests)
    .set({ tempUsedAt: new Date(), status: "completed" })
    .where(and(eq(passwordResetRequests.userId, userId), eq(passwordResetRequests.status, "issued")));
  return { changed: true };
}
