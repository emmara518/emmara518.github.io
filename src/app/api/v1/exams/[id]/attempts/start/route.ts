import { requireApiUser } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { err, ok, isUuid } from "@/lib/http";
import { startAttempt } from "@/lib/services/exams.service";
import { toEnvelope } from "@/lib/errors";
import { authError } from "@/lib/http";

/**
 * Starts the clock. The server writes startedAt and returns the deadline; a
 * second call returns the SAME deadline instead of a fresh one, so reloading the
 * page cannot buy the student more time.
 */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser();
  if (!("user" in auth)) return authError(auth.status);
  if (!can(auth.user.role, "exam:attempt")) return err(403, "FORBIDDEN", "حسابك لا يملك دخول الامتحانات");

  const { id } = await params;
  if (!isUuid(id)) return err(404, "NOT_FOUND", "العنصر غير موجود");

  try {
    return ok(await startAttempt(id, auth.user.id), { status: 201 });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
