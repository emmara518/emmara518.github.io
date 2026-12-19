import { requireApiUser } from "@/lib/auth";
import { ADMIN_ROLES, can } from "@/lib/rbac";
import { err, ok, parseJson } from "@/lib/http";
import { z } from "zod";
import { db } from "@/db";
import { auditLogs, examQuestions, exams, questionBank } from "@/db/schema";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { toEnvelope } from "@/lib/errors";

/** Questions already attached to this exam, in exam order. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return err(401, "UNAUTHENTICATED", "منطقة إدارية");
  const { id } = await params;
  try {
    const rows = await db
      .select({
        id: examQuestions.id,
        questionId: examQuestions.questionId,
        sortOrder: examQuestions.sortOrder,
        prompt: questionBank.prompt,
        /* This exam's marks when it sets them, the bank's otherwise — the same
           COALESCE the total uses, so an old exam never reads as zero. */
        marks: sql<number>`COALESCE(${examQuestions.marks}, ${questionBank.marks})`,
        bankMarks: questionBank.marks,
        ownMarks: examQuestions.marks,
        difficulty: questionBank.difficulty,
      })
      .from(examQuestions)
      .innerJoin(questionBank, eq(questionBank.id, examQuestions.questionId))
      .where(eq(examQuestions.examId, id))
      .orderBy(asc(examQuestions.sortOrder));
    return ok({ questions: rows });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}

const attachSchema = z.object({
  questionIds: z.array(z.string().uuid()).min(1).max(200),
});

/** Attach questions to the exam, appending after the ones already there. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return err(401, "UNAUTHENTICATED", "منطقة إدارية");
  if (!can(auth.user.role, "admin:write")) return err(403, "FORBIDDEN", "لا تملك صلاحية التعديل");

  const parsed = await parseJson(request, attachSchema);
  if ("response" in parsed) return parsed.response;
  const { id } = await params;

  try {
    const [exam] = await db.select({ id: exams.id, title: exams.title }).from(exams).where(eq(exams.id, id)).limit(1);
    if (!exam) return err(404, "EXAM_NOT_FOUND", "الامتحان غير موجود");

    const existing = await db
      .select({ questionId: examQuestions.questionId, sortOrder: examQuestions.sortOrder })
      .from(examQuestions)
      .where(eq(examQuestions.examId, id));
    const already = new Set(existing.map((r) => r.questionId));
    const next = parsed.data.questionIds.filter((q) => !already.has(q));
    let order = existing.reduce((m, r) => Math.max(m, r.sortOrder), -1) + 1;

    if (next.length) {
      // Only real questions can be attached; a bad id must not half-write.
      const real = await db.select({ id: questionBank.id }).from(questionBank).where(inArray(questionBank.id, next));
      const realIds = new Set(real.map((r) => r.id));
      const values = next.filter((q) => realIds.has(q)).map((questionId) => ({ examId: id, questionId, sortOrder: order++ }));
      if (values.length) await db.insert(examQuestions).values(values);
    }

    await db.insert(auditLogs).values({
      actorId: auth.user.id,
      action: "exams.attach_questions",
      entity: "exam",
      entityId: id,
      meta: { examTitle: exam.title, added: next.length, skipped: parsed.data.questionIds.length - next.length },
    });

    return ok({ added: next.length, skipped: parsed.data.questionIds.length - next.length }, { status: 201 });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}

const reorderSchema = z.union([
  z.object({ questionIds: z.array(z.string().uuid()).min(1).max(200) }),
  z.object({ questionId: z.string().uuid(), marks: z.number().int().min(0).max(1000) }),
]);

/** Reorder the exam's questions to the given order. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return err(401, "UNAUTHENTICATED", "منطقة إدارية");
  if (!can(auth.user.role, "admin:write")) return err(403, "FORBIDDEN", "لا تملك صلاحية التعديل");

  const parsed = await parseJson(request, reorderSchema);
  if ("response" in parsed) return parsed.response;
  const { id } = await params;

  try {
    const body = parsed.data as { questionIds?: string[]; questionId?: string; marks?: number };
    if (body.marks !== undefined && body.questionId) {
      /* One question's marks inside this exam. 0 is allowed on purpose: a
         question can be shown without counting toward the total. */
      await db
        .update(examQuestions)
        .set({ marks: body.marks })
        .where(and(eq(examQuestions.examId, id), eq(examQuestions.questionId, body.questionId)));
      await db.insert(auditLogs).values({
        actorId: auth.user.id,
        action: "exam_questions.marks",
        entity: "exam_questions",
        entityId: body.questionId,
        meta: { examId: id, marks: body.marks },
      });
      return ok({ questionId: body.questionId, marks: body.marks });
    }
    const order = body.questionIds ?? [];
    await db.transaction(async (tx) => {
      for (const [i, questionId] of order.entries()) {
        await tx
          .update(examQuestions)
          .set({ sortOrder: i })
          .where(and(eq(examQuestions.examId, id), eq(examQuestions.questionId, questionId)));
      }
    });
    return ok({ reordered: order.length });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}

/** Detach one question from the exam. */
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return err(401, "UNAUTHENTICATED", "منطقة إدارية");
  if (!can(auth.user.role, "admin:write")) return err(403, "FORBIDDEN", "لا تملك صلاحية التعديل");

  const { id } = await params;
  const questionId = new URL(request.url).searchParams.get("questionId");
  if (!questionId) return err(422, "QUESTION_REQUIRED", "حدد السؤال");

  try {
    await db.delete(examQuestions).where(and(eq(examQuestions.examId, id), eq(examQuestions.questionId, questionId)));
    await db.insert(auditLogs).values({
      actorId: auth.user.id,
      action: "exams.detach_question",
      entity: "exam",
      entityId: id,
      meta: { questionId },
    });
    return ok({ removed: true });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
