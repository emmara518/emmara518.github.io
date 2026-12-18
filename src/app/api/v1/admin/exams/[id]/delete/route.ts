import { requireApiUser } from "@/lib/auth";
import { ADMIN_ROLES, can } from "@/lib/rbac";
import { err, ok } from "@/lib/http";
import { db } from "@/db";
import { exams, auditLogs, examAttempts } from "@/db/schema";
import { eq, count } from "drizzle-orm";
import { toEnvelope } from "@/lib/errors";
import { authError } from "@/lib/http";

/**
 * Deleting an exam used to run `delete from exams`, and the attempt rows went
 * with it through ON DELETE CASCADE — every student's graded paper, silently.
 *
 * The default is now ARCHIVE: the exam leaves the students' view but the record
 * and the attempts stay. A hard delete has to be asked for explicitly, and when
 * the exam has attempts it also has to carry the attempt count as confirmation,
 * so a single stray click cannot erase a class's results.
 */
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status);
  if (!can(auth.user.role, "admin:write")) return err(403, "FORBIDDEN", "لا تملك صلاحية حذف الامتحانات");

  const { id } = await params;
  const url = new URL(request.url);
  const mode = url.searchParams.get("mode") ?? "archive";

  try {
    const existing = await db
      .select({ title: exams.title, isPublished: exams.isPublished })
      .from(exams)
      .where(eq(exams.id, id))
      .limit(1);
    if (!existing[0]) return err(404, "NOT_FOUND", "الامتحان غير موجود");

    const attemptsRow = await db
      .select({ value: count() })
      .from(examAttempts)
      .where(eq(examAttempts.examId, id));
    const attempts = Number(attemptsRow[0]?.value ?? 0);

    if (mode !== "purge") {
      await db.update(exams).set({ isPublished: false, isActive: false }).where(eq(exams.id, id));
      await db.insert(auditLogs).values({
        actorId: auth.user.id,
        action: "exams.archive",
        entity: "exams",
        entityId: id,
        meta: { title: existing[0].title, attempts },
      });
      return ok({ id, archived: true, attempts, deleted: false });
    }

    const confirmation = url.searchParams.get("confirm") ?? "";
    if (attempts > 0 && confirmation !== String(attempts)) {
      return err(
        409,
        "EXAM_HAS_ATTEMPTS",
        `الامتحان عليه ${attempts} محاولة مسجّلة. الحذف النهائي هيمسحها. لو متأكد، أعد الطلب مع تأكيد عدد المحاولات (${attempts}).`,
      );
    }

    await db.delete(exams).where(eq(exams.id, id));

    await db.insert(auditLogs).values({
      actorId: auth.user.id,
      action: "exams.delete",
      entity: "exams",
      entityId: id,
      meta: { title: existing[0].title, attempts },
    });

    return ok({ id, deleted: true, archived: false, attempts });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
