import { requireApiUser } from "@/lib/auth";
import { ADMIN_ROLES, can } from "@/lib/rbac";
import { err, ok, parseJson } from "@/lib/http";
import { z } from "zod";
import { db } from "@/db";
import { exams, auditLogs, examQuestions } from "@/db/schema";
import { eq } from "drizzle-orm";
import { toEnvelope } from "@/lib/errors";
import { authError } from "@/lib/http";

const patchExamSchema = z.object({
  isPublished: z.boolean().optional(),
  durationMin: z.number().int().min(5).max(300).optional(),
  title: z.string().trim().min(3).max(160).optional(),
  /* Everything the create form can set has to be editable afterwards: an exam
     used to be frozen at creation, so a wrong attempt limit or a missing pass
     mark meant building a new exam and losing its attempts. */
  description: z.string().trim().max(500).optional().nullable(),
  type: z.enum(["graded", "practice", "quiz", "surprise", "final", "diagnostic"]).optional(),
  maxAttempts: z.number().int().min(1).max(20).optional().nullable(),
  passingScore: z.number().int().min(0).max(100).optional(),
  shuffleQuestions: z.boolean().optional(),
  showResultsImmediately: z.boolean().optional(),
  availableFrom: z.string().datetime().optional().nullable(),
  availableUntil: z.string().datetime().optional().nullable(),
  /* Archiving an exam used to be one-way: nothing in this schema could put it
     back, so a mis-click ended the exam for good. */
  isActive: z.boolean().optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status, "منطقة إدارية");
  if (!can(auth.user.role, "admin:write")) return err(403, "FORBIDDEN", "لا تملك صلاحية التعديل");

  const parsed = await parseJson(request, patchExamSchema);
  if ("response" in parsed) return parsed.response;
  const { id } = await params;

  try {
    const updateData: Record<string, unknown> = {};
    if (parsed.data.isPublished !== undefined) {
      updateData.isPublished = parsed.data.isPublished;
      /* Archiving writes isPublished=false AND isActive=false, so publishing
         from the status chip used to leave isActive=false behind: the row read
         «منشور ومتاح» while students still could not see the exam. Publishing
         now clears the archive flag too, so both paths end in the same state. */
      if (parsed.data.isPublished) updateData.isActive = true;
    }
    if (parsed.data.durationMin !== undefined) updateData.durationMin = parsed.data.durationMin;
    if (parsed.data.title !== undefined) updateData.title = parsed.data.title;
    if (parsed.data.description !== undefined) updateData.description = parsed.data.description ?? "";
    if (parsed.data.type !== undefined) updateData.type = parsed.data.type;
    if (parsed.data.maxAttempts !== undefined) updateData.maxAttempts = parsed.data.maxAttempts;
    if (parsed.data.passingScore !== undefined) updateData.passingScore = parsed.data.passingScore;
    if (parsed.data.shuffleQuestions !== undefined) updateData.shuffleQuestions = parsed.data.shuffleQuestions;
    if (parsed.data.showResultsImmediately !== undefined) {
      updateData.showResultsImmediately = parsed.data.showResultsImmediately;
    }
    if (parsed.data.availableFrom !== undefined) {
      updateData.availableFrom = parsed.data.availableFrom ? new Date(parsed.data.availableFrom) : null;
    }
    if (parsed.data.isActive !== undefined) updateData.isActive = parsed.data.isActive;
    if (parsed.data.availableUntil !== undefined) {
      updateData.availableUntil = parsed.data.availableUntil ? new Date(parsed.data.availableUntil) : null;
    }

    if (Object.keys(updateData).length === 0) {
      return err(400, "BAD_REQUEST", "لا توجد تعديلات محددة");
    }

    // An exam with no questions must not go live: the student would sit in
    // front of an empty paper with a running clock.
    if (parsed.data.isPublished === true) {
      const attached = await db
        .select({ id: examQuestions.id })
        .from(examQuestions)
        .where(eq(examQuestions.examId, id))
        .limit(1);
      if (!attached.length) {
        return err(422, "EXAM_HAS_NO_QUESTIONS", "الامتحان من غير أي أسئلة — ضيف أسئلة قبل النشر");
      }
    }

    await db.update(exams).set(updateData).where(eq(exams.id, id));

    await db.insert(auditLogs).values({
      actorId: auth.user.id,
      action: "exams.patch",
      entity: "exams",
      entityId: id,
      meta: updateData,
    });

    return ok({ id, ...updateData });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
