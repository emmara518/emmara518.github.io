import { and, desc, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { courses, grades, sessions, subscriptions, users } from "@/db/schema";
import type { SessionUser } from "../auth";
import { ServiceError } from "../errors";

/**
 * Student account read models — profile, subscriptions, active sessions.
 * All queries are strictly scoped to the authenticated user id.
 */

export async function getAccountOverview(userId: string, currentToken: string | null) {
  const [profileRows, subscriptionRows, sessionRows] = await Promise.all([
    db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        phone: users.phone,
        guardianPhone: users.guardianPhone,
        role: users.role,
        avatarUrl: users.avatarUrl,
        createdAt: users.createdAt,
        gradeName: grades.name,
      })
      .from(users)
      .leftJoin(grades, eq(users.gradeId, grades.id))
      .where(eq(users.id, userId))
      .limit(1),
    db
      .select({
        id: subscriptions.id,
        status: subscriptions.status,
        startsAt: subscriptions.startsAt,
        endsAt: subscriptions.endsAt,
        courseTitle: courses.title,
        courseSlug: courses.slug,
      })
      .from(subscriptions)
      .innerJoin(courses, eq(subscriptions.courseId, courses.id))
      .where(eq(subscriptions.userId, userId))
      .orderBy(desc(subscriptions.startsAt)),
    db
      .select({
        id: sessions.id,
        createdAt: sessions.createdAt,
        expiresAt: sessions.expiresAt,
        token: sessions.token,
      })
      .from(sessions)
      .where(eq(sessions.userId, userId))
      .orderBy(desc(sessions.createdAt))
      .limit(20),
  ]);

  const profile = profileRows[0] ?? null;

  return {
    profile,
    subscriptions: subscriptionRows,
    sessions: sessionRows.map((s) => ({
      id: s.id,
      createdAt: s.createdAt,
      expiresAt: s.expiresAt,
      isCurrent: currentToken !== null && s.token === currentToken,
    })),
  };
}

/** Logs out every device except the current session. */
export async function destroyOtherSessions(userId: string, currentToken: string) {
  const rows = await db
    .delete(sessions)
    .where(and(eq(sessions.userId, userId), ne(sessions.token, currentToken)))
    .returning({ id: sessions.id });
  return { revoked: rows.length };
}

export type ProfileUpdate = { name?: string; email?: string; phone?: string; guardianPhone?: string };

/** The signed-in user's own row, the same shape the settings screen edits. */
export async function getOwnProfile(userId: string) {
  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      phone: users.phone,
      guardianPhone: users.guardianPhone,
      role: users.role,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  const profile = rows[0] ?? null;
  if (!profile) throw new ServiceError(404, "NOT_FOUND", "الحساب غير موجود");
  return profile;
}

/**
 * Self-service profile edit.
 *
 * The settings form used to send nothing and call /me/preferences with an empty
 * body, so the screen said «تم الحفظ» while the row never changed. The typed
 * values land here now, and the identifiers a student signs in with (email,
 * phone) are checked for collisions before they are written.
 */
export async function updateOwnProfile(userId: string, input: ProfileUpdate) {
  const patch: { name?: string; email?: string; phone?: string | null; guardianPhone?: string | null } = {};

  if (input.name !== undefined) patch.name = input.name.trim();

  if (input.email !== undefined) {
    const email = input.email.toLowerCase().trim();
    const taken = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.email, email), ne(users.id, userId)))
      .limit(1);
    if (taken[0]) throw new ServiceError(409, "EMAIL_TAKEN", "البريد ده مستخدم في حساب تاني");
    patch.email = email;
  }

  if (input.phone !== undefined) {
    const phone = input.phone.trim();
    if (phone === "") {
      patch.phone = null;
    } else {
      const taken = await db
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.phone, phone), ne(users.id, userId)))
        .limit(1);
      if (taken[0]) throw new ServiceError(409, "PHONE_TAKEN", "رقم الموبايل ده مستخدم في حساب تاني");
      patch.phone = phone;
    }
  }

  /* The guardian phone is what links a parent account to this student, and the
     register form makes it optional. Without this the only moment to set it was
     signup: a student who skipped it could never give their parent access. */
  if (input.guardianPhone !== undefined) {
    const guardian = input.guardianPhone.trim();
    patch.guardianPhone = guardian === "" ? null : guardian;
  }

  if (Object.keys(patch).length === 0) {
    throw new ServiceError(400, "EMPTY_UPDATE", "مفيش أي بيانات للتحديث");
  }

  const rows = await db
    .update(users)
    .set(patch)
    .where(eq(users.id, userId))
    .returning({
      id: users.id,
      name: users.name,
      email: users.email,
      phone: users.phone,
      role: users.role,
      createdAt: users.createdAt,
    });
  const profile = rows[0] ?? null;
  if (!profile) throw new ServiceError(404, "NOT_FOUND", "الحساب غير موجود");
  return profile;
}
