import { requireApiUser } from "@/lib/auth";
import { ADMIN_ROLES, can } from "@/lib/rbac";
import { err, ok } from "@/lib/http";
import { authError } from "@/lib/http";
import { db } from "@/db";
import { examAttempts, users } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { toEnvelope } from "@/lib/errors";

/** Who sat this exam, when, and with what result — read-only. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status);
  if (!can(auth.user.role, "admin:read")) return err(403, "FORBIDDEN", "لا تملك صلاحية القراءة");
  const { id } = await params;
  try {
    const rows = await db
      .select({
        id: examAttempts.id,
        userId: examAttempts.userId,
        studentName: users.name,
        studentEmail: users.email,
        studentPhone: users.phone,
        score: examAttempts.score,
        totalMarks: examAttempts.totalMarks,
        startedAt: examAttempts.startedAt,
        submittedAt: examAttempts.submittedAt,
        autoSubmitted: examAttempts.autoSubmitted,
      })
      .from(examAttempts)
      .innerJoin(users, eq(examAttempts.userId, users.id))
      .where(eq(examAttempts.examId, id))
      .orderBy(desc(examAttempts.startedAt))
      .limit(500);
    return ok({ attempts: rows });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
