import crypto from "node:crypto";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { centerCodeUses, centerCodes, courses, notifications, subscriptions } from "@/db/schema";
import { ServiceError } from "../errors";

/**
 * Centre card codes («محاضرات و اكواد السنتر»).
 *
 * A centre prints an 11-digit code on a card; the student types it here and the
 * course the centre paid for opens on their account. The code is single-use per
 * student, the centre can cap total uses and an expiry, and the access it grants
 * is the same full-duration subscription an access coupon grants — nothing about
 * price or duration is invented here.
 */

/** 11 digits, no leading zero, exactly the shape printed on the card. */
function newCode(): string {
  const n = crypto.randomInt(10_000_000_000, 99_999_999_999);
  return String(n);
}

export type CenterCodeView = {
  code: string;
  centerName: string;
  courseTitle: string;
  maxUses: number;
  usedCount: number;
  expiresAt: Date | null;
  createdAt: Date;
};

export async function createCenterCodes(input: {
  courseId: string;
  centerName?: string;
  count?: number;
  maxUses?: number;
  expiresAt?: Date | null;
  createdBy: string;
}): Promise<CenterCodeView[]> {
  const count = Math.min(Math.max(1, input.count ?? 1), 200);
  const maxUses = Math.min(Math.max(1, input.maxUses ?? 1), 500);

  const courseRows = await db
    .select({ id: courses.id, title: courses.title, status: courses.status })
    .from(courses)
    .where(eq(courses.id, input.courseId))
    .limit(1);
  const course = courseRows[0];
  if (!course) throw new ServiceError(404, "COURSE_NOT_FOUND", "الكورس غير موجود");
  if (course.status !== "published") {
    throw new ServiceError(422, "COURSE_NOT_PUBLISHED", "الكورس لسه مش منشور");
  }

  const created: CenterCodeView[] = [];
  for (let i = 0; i < count; i += 1) {
    /* A collision is astronomically unlikely but not impossible; retry a few
       times rather than fail the whole batch on it. */
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const code = newCode();
      const inserted = await db
        .insert(centerCodes)
        .values({
          code,
          courseId: course.id,
          centerName: (input.centerName ?? "").trim().slice(0, 120),
          maxUses,
          expiresAt: input.expiresAt ?? null,
          createdBy: input.createdBy,
        })
        .onConflictDoNothing({ target: centerCodes.code })
        .returning();
      const row = inserted[0];
      if (row) {
        created.push({
          code: row.code,
          centerName: row.centerName,
          courseTitle: course.title,
          maxUses: row.maxUses,
          usedCount: row.usedCount,
          expiresAt: row.expiresAt,
          createdAt: row.createdAt,
        });
        break;
      }
    }
  }
  if (created.length === 0) {
    throw new ServiceError(500, "CODE_GENERATION_FAILED", "تعذر توليد الأكواد، حاول تاني");
  }
  return created;
}

export async function listCenterCodesAdmin(): Promise<CenterCodeView[]> {
  const rows = await db
    .select({
      code: centerCodes.code,
      centerName: centerCodes.centerName,
      courseTitle: courses.title,
      maxUses: centerCodes.maxUses,
      usedCount: centerCodes.usedCount,
      expiresAt: centerCodes.expiresAt,
      createdAt: centerCodes.createdAt,
    })
    .from(centerCodes)
    .innerJoin(courses, eq(courses.id, centerCodes.courseId))
    .orderBy(desc(centerCodes.createdAt))
    .limit(200);
  return rows;
}

export type MyCenterCodeView = {
  code: string;
  courseTitle: string;
  courseSlug: string;
  centerName: string;
  usedAt: Date;
};

export async function listMyCenterCodeUses(userId: string): Promise<MyCenterCodeView[]> {
  return db
    .select({
      code: centerCodes.code,
      courseTitle: courses.title,
      courseSlug: courses.slug,
      centerName: centerCodes.centerName,
      usedAt: centerCodeUses.usedAt,
    })
    .from(centerCodeUses)
    .innerJoin(centerCodes, eq(centerCodes.id, centerCodeUses.codeId))
    .innerJoin(courses, eq(courses.id, centerCodes.courseId))
    .where(eq(centerCodeUses.userId, userId))
    .orderBy(desc(centerCodeUses.usedAt))
    .limit(50);
}

export async function redeemCenterCode(userId: string, rawCode: string) {
  const code = String(rawCode ?? "").replace(/\D/g, "");
  if (code.length !== 11) {
    throw new ServiceError(422, "CODE_INVALID", "اكتب الكود المكون من ١١ رقم");
  }

  return db.transaction(async (tx) => {
    const rows = await tx.select().from(centerCodes).where(eq(centerCodes.code, code)).limit(1);
    const row = rows[0];
    if (!row) throw new ServiceError(404, "CODE_NOT_FOUND", "الكود غير صحيح");
    if (row.expiresAt && row.expiresAt <= new Date()) {
      throw new ServiceError(422, "CODE_EXPIRED", "انتهت صلاحية هذا الكود");
    }
    if (row.usedCount >= row.maxUses) {
      throw new ServiceError(422, "CODE_EXHAUSTED", "تم استنفاد عدد استخدامات هذا الكود");
    }

    const dup = await tx
      .select({ id: centerCodeUses.id })
      .from(centerCodeUses)
      .where(and(eq(centerCodeUses.codeId, row.id), eq(centerCodeUses.userId, userId)))
      .limit(1);
    if (dup[0]) throw new ServiceError(409, "CODE_ALREADY_USED", "انت استخدمت الكود ده قبل كده");

    const courseRows = await tx
      .select({ id: courses.id, title: courses.title, slug: courses.slug, status: courses.status })
      .from(courses)
      .where(eq(courses.id, row.courseId))
      .limit(1);
    const course = courseRows[0];
    if (!course || course.status !== "published") {
      throw new ServiceError(422, "CODE_COURSE_UNAVAILABLE", "الكورس المرتبط بالكود مش متاح حاليًا");
    }

    const existing = await tx
      .select({ id: subscriptions.id })
      .from(subscriptions)
      .where(and(eq(subscriptions.userId, userId), eq(subscriptions.courseId, course.id)))
      .limit(1);
    if (existing[0]) throw new ServiceError(409, "ALREADY_ENROLLED", "انت مسجل بالفعل في الكورس ده");

    await tx.insert(centerCodeUses).values({ codeId: row.id, userId });
    await tx
      .update(centerCodes)
      .set({ usedCount: sql`${centerCodes.usedCount} + 1` })
      .where(eq(centerCodes.id, row.id));

    // Same access an access coupon grants: full duration, no expiry.
    await tx.insert(subscriptions).values({
      userId,
      courseId: course.id,
      status: "active",
      startsAt: new Date(),
      endsAt: null,
    });

    await tx.insert(notifications).values({
      userId,
      title: "تم فتح الكورس",
      body: `كود السنتر ${code} فتح لك كورس «${course.title}». بالتوفيق!`,
      kind: "system",
    });

    return { courseTitle: course.title, courseSlug: course.slug };
  });
}
