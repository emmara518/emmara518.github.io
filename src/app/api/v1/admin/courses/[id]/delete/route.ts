import { requireApiUser } from "@/lib/auth";
import { ADMIN_ROLES, can } from "@/lib/rbac";
import { err, ok } from "@/lib/http";
import { db } from "@/db";
import { courses, auditLogs } from "@/db/schema";
import { eq } from "drizzle-orm";
import { toEnvelope } from "@/lib/errors";
import { authError } from "@/lib/http";

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status);
  if (!can(auth.user.role, "admin:write")) return err(403, "FORBIDDEN", "لا تملك صلاحية حذف الكورسات");

  const { id } = await params;
  try {
    const existing = await db.select({ title: courses.title }).from(courses).where(eq(courses.id, id)).limit(1);
    if (!existing[0]) return err(404, "NOT_FOUND", "الكورس غير موجود");

    await db.delete(courses).where(eq(courses.id, id));

    await db.insert(auditLogs).values({
      actorId: auth.user.id,
      action: "courses.delete",
      entity: "courses",
      entityId: id,
      meta: { title: existing[0].title },
    });

    return ok({ id, deleted: true });
  } catch (e) {
    const message = `${(e as { message?: string })?.message ?? ""} ${(e as { cause?: { message?: string } })?.cause?.message ?? ""}`;
    if (message.includes("violates foreign key constraint")) {
      return err(
        409,
        "COURSE_IN_USE",
        "الكورس عليه طلبات أو اشتراكات أو امتحانات، فمش هينفع يتحذف. أرشِفه بدل الحذف.",
      );
    }
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
