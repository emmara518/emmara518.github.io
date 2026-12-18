import { requireApiUser } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { err, ok, isUuid } from "@/lib/http";
import { getExamRoom } from "@/lib/services/exams.service";
import { toEnvelope } from "@/lib/errors";
import { authError } from "@/lib/http";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser();
  if (!("user" in auth)) return authError(auth.status);
  if (!can(auth.user.role, "exam:attempt")) return err(403, "FORBIDDEN", "حسابك لا يملك دخول الامتحانات");

  const { id } = await params;

  if (!isUuid(id)) return err(404, "NOT_FOUND", "العنصر غير موجود");
  try {
    const room = await getExamRoom(id, auth.user.id);
    return ok(room);
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
