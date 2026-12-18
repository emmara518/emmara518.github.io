import { asc, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { auditLogs, essayQuestions, essayReviews, exams, lessons, sessions, subjects, users } from "@/db/schema";
import { ServiceError } from "../errors";
import type { SessionUser } from "../auth";

/**
 * Essay (مقالي) questions, their review log, prepaid lectures and session
 * revocation. One question row carries the prompt, max score, subject, exam and
 * the correction due date; each review row is one reviewer's verdict on one
 * student's answer — the schedule screen and the review screen read the same two
 * tables.
 */

export type EssayDecision = "pending" | "approved" | "rejected" | "needs_revision";

export interface EssayQuestionRow {
  id: string; prompt: string; maxScore: number;
  subjectId: string | null; subjectName: string | null;
  examId: string | null; examTitle: string | null;
  reviewDueAt: string | null; isActive: boolean;
  reviewsCount: number; gradedCount: number; createdAt: string;
}

export interface EssayReviewRow {
  id: string; questionId: string; questionPrompt: string;
  studentId: string; studentName: string; studentEmail: string;
  reviewerName: string | null; decision: EssayDecision;
  score: number | null; note: string; reviewedAt: string;
}

export async function listEssayQuestionsAdmin(): Promise<EssayQuestionRow[]> {
  const rows = await db
    .select({
      id: essayQuestions.id, prompt: essayQuestions.prompt, maxScore: essayQuestions.maxScore,
      subjectId: essayQuestions.subjectId, subjectName: subjects.name,
      examId: essayQuestions.examId, examTitle: exams.title,
      reviewDueAt: essayQuestions.reviewDueAt, isActive: essayQuestions.isActive,
      createdAt: essayQuestions.createdAt,
      reviewsCount: sql<number>`(SELECT count(*)::int FROM ${essayReviews} WHERE ${essayReviews.questionId} = ${essayQuestions.id})`,
      gradedCount: sql<number>`(SELECT count(*)::int FROM ${essayReviews} WHERE ${essayReviews.questionId} = ${essayQuestions.id} AND ${essayReviews.decision} <> 'pending')`,
    })
    .from(essayQuestions)
    .leftJoin(subjects, eq(essayQuestions.subjectId, subjects.id))
    .leftJoin(exams, eq(essayQuestions.examId, exams.id))
    .orderBy(asc(essayQuestions.reviewDueAt), desc(essayQuestions.createdAt));

  return rows.map((r) => ({
    ...r,
    reviewDueAt: r.reviewDueAt ? r.reviewDueAt.toISOString() : null,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function createEssayQuestion(
  actor: SessionUser,
  input: { prompt: string; maxScore?: number; subjectId?: string | null; examId?: string | null; reviewDueAt?: string | null },
) {
  const prompt = input.prompt.trim();
  if (prompt.length < 5) throw new ServiceError(400, "PROMPT_TOO_SHORT", "نص السؤال قصير جداً");
  const [created] = await db
    .insert(essayQuestions)
    .values({
      prompt,
      maxScore: input.maxScore ?? 10,
      subjectId: input.subjectId || null,
      examId: input.examId || null,
      reviewDueAt: input.reviewDueAt ? new Date(input.reviewDueAt) : null,
    })
    .returning({ id: essayQuestions.id });
  await db.insert(auditLogs).values({
    actorId: actor.id, action: "essay_question.create", entity: "essay_questions", entityId: created.id,
    meta: { maxScore: input.maxScore ?? 10, reviewDueAt: input.reviewDueAt ?? null },
  });
  return created;
}

export async function updateEssayQuestion(
  actor: SessionUser,
  id: string,
  input: Partial<{ prompt: string; maxScore: number; subjectId: string | null; examId: string | null; reviewDueAt: string | null; isActive: boolean }>,
) {
  const [existing] = await db.select({ id: essayQuestions.id }).from(essayQuestions).where(eq(essayQuestions.id, id)).limit(1);
  if (!existing) throw new ServiceError(404, "NOT_FOUND", "السؤال غير موجود");
  const patch: Record<string, unknown> = { updatedAt: new Date() };
  if (input.prompt !== undefined) patch.prompt = input.prompt.trim();
  if (input.maxScore !== undefined) patch.maxScore = input.maxScore;
  if (input.subjectId !== undefined) patch.subjectId = input.subjectId || null;
  if (input.examId !== undefined) patch.examId = input.examId || null;
  if (input.reviewDueAt !== undefined) patch.reviewDueAt = input.reviewDueAt ? new Date(input.reviewDueAt) : null;
  if (input.isActive !== undefined) patch.isActive = input.isActive;
  await db.update(essayQuestions).set(patch).where(eq(essayQuestions.id, id));
  await db.insert(auditLogs).values({ actorId: actor.id, action: "essay_question.update", entity: "essay_questions", entityId: id, meta: { changes: Object.keys(patch).filter((k) => k !== "updatedAt") } });
  return { ok: true };
}

export async function listEssayReviewsAdmin(questionId?: string): Promise<EssayReviewRow[]> {
  const reviewerName = sql<string | null>`(SELECT u2.name FROM users u2 WHERE u2.id = ${essayReviews.reviewerId})`;
  const rows = await db
    .select({
      id: essayReviews.id, questionId: essayReviews.questionId, questionPrompt: essayQuestions.prompt,
      studentId: essayReviews.studentId, studentName: users.name, studentEmail: users.email,
      reviewerName, decision: essayReviews.decision, score: essayReviews.score,
      note: essayReviews.note, reviewedAt: essayReviews.reviewedAt,
    })
    .from(essayReviews)
    .innerJoin(essayQuestions, eq(essayReviews.questionId, essayQuestions.id))
    .innerJoin(users, eq(essayReviews.studentId, users.id))
    .where(questionId ? eq(essayReviews.questionId, questionId) : undefined)
    .orderBy(desc(essayReviews.reviewedAt))
    .limit(200);

  return rows.map((r) => ({ ...r, decision: r.decision as EssayDecision, reviewedAt: r.reviewedAt.toISOString() }));
}

export async function createEssayReview(
  actor: SessionUser,
  input: { questionId: string; studentId: string; decision: EssayDecision; score?: number | null; note?: string },
) {
  const [q] = await db.select().from(essayQuestions).where(eq(essayQuestions.id, input.questionId)).limit(1);
  if (!q) throw new ServiceError(404, "QUESTION_NOT_FOUND", "السؤال غير موجود");
  const [student] = await db.select({ id: users.id }).from(users).where(eq(users.id, input.studentId)).limit(1);
  if (!student) throw new ServiceError(404, "STUDENT_NOT_FOUND", "الطالب غير موجود");
  if (input.score !== undefined && input.score !== null && input.score > q.maxScore) {
    throw new ServiceError(400, "SCORE_TOO_HIGH", `الدرجة أكبر من درجة السؤال (${q.maxScore})`);
  }
  const [created] = await db
    .insert(essayReviews)
    .values({
      questionId: input.questionId, studentId: input.studentId, reviewerId: actor.id,
      decision: input.decision, score: input.score ?? null,
      note: input.note?.trim() ?? "", reviewedAt: new Date(),
    })
    .returning({ id: essayReviews.id });
  await db.insert(auditLogs).values({
    actorId: actor.id, action: "essay_review.create", entity: "essay_reviews", entityId: created.id,
    meta: { questionId: input.questionId, studentId: input.studentId, decision: input.decision, score: input.score ?? null },
  });
  return created;
}

export async function setLessonPrepaid(actor: SessionUser, lessonId: string, input: { isPrepaid: boolean; prepaidPriceCents?: number }) {
  const [lesson] = await db.select({ id: lessons.id }).from(lessons).where(eq(lessons.id, lessonId)).limit(1);
  if (!lesson) throw new ServiceError(404, "NOT_FOUND", "المحاضرة غير موجودة");
  await db.update(lessons).set({ isPrepaid: input.isPrepaid, prepaidPriceCents: input.prepaidPriceCents ?? 0 }).where(eq(lessons.id, lessonId));
  await db.insert(auditLogs).values({
    actorId: actor.id, action: "lesson.prepaid.update", entity: "lessons", entityId: lessonId,
    meta: { isPrepaid: input.isPrepaid, prepaidPriceCents: input.prepaidPriceCents ?? 0 },
  });
  return { ok: true };
}

export async function listSessionsAdmin(onlyRevoked = false) {
  const rows = await db
    .select({
      id: sessions.id, userId: sessions.userId, userName: users.name, userEmail: users.email,
      createdAt: sessions.createdAt, expiresAt: sessions.expiresAt, revokedAt: sessions.revokedAt,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(onlyRevoked ? sql`${sessions.revokedAt} IS NOT NULL` : undefined)
    .orderBy(desc(sessions.createdAt))
    .limit(100);
  return rows.map((r) => ({
    ...r,
    createdAt: r.createdAt.toISOString(),
    expiresAt: r.expiresAt.toISOString(),
    revokedAt: r.revokedAt ? r.revokedAt.toISOString() : null,
  }));
}

export async function revokeSession(actor: SessionUser, sessionId: string) {
  const [row] = await db.select({ id: sessions.id, userId: sessions.userId }).from(sessions).where(eq(sessions.id, sessionId)).limit(1);
  if (!row) throw new ServiceError(404, "NOT_FOUND", "الجلسة غير موجودة");
  await db.update(sessions).set({ revokedAt: new Date() }).where(eq(sessions.id, sessionId));
  await db.insert(auditLogs).values({ actorId: actor.id, action: "session.revoke", entity: "sessions", entityId: sessionId, meta: { userId: row.userId } });
  return { ok: true };
}
