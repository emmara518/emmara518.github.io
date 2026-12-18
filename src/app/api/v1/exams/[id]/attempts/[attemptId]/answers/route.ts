import { requireApiUser } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { err, ok, parseJson, isUuid } from "@/lib/http";
import { attemptAnswersSchema } from "@/lib/contracts";
import { saveAttemptAnswers } from "@/lib/services/exams.service";
import { toEnvelope } from "@/lib/errors";
import { authError } from "@/lib/http";

/**
 * Saves the answers typed so far on an open attempt. A reload used to lose every
 * answer because they only ever lived in React state; this is the draft the
 * client syncs to (localStorage is the offline first layer).
 */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string; attemptId: string }> }) {
  const auth = await requireApiUser();
  if (!("user" in auth)) return authError(auth.status);
  if (!can(auth.user.role, "exam:attempt")) return err(403, "FORBIDDEN", "حسابك لا يملك دخول الامتحانات");

  const parsed = await parseJson(request, attemptAnswersSchema);
  if ("response" in parsed) return parsed.response;

  const { id, attemptId } = await params;
  if (!isUuid(id) || !isUuid(attemptId)) return err(404, "NOT_FOUND", "العنصر غير موجود");

  try {
    return ok(await saveAttemptAnswers(id, auth.user.id, attemptId, parsed.data.answers));
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
