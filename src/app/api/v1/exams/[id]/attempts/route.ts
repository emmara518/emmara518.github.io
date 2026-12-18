import { requireApiUser } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { err, ok, parseJson, isUuid } from "@/lib/http";
import { examSubmitSchema } from "@/lib/contracts";
import { submitAttempt } from "@/lib/services/exams.service";
import { toEnvelope } from "@/lib/errors";
import { authError } from "@/lib/http";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser();
  if (!("user" in auth)) return authError(auth.status);
  if (!can(auth.user.role, "exam:attempt")) return err(403, "FORBIDDEN", "حسابك لا يملك دخول الامتحانات");

  const parsed = await parseJson(request, examSubmitSchema);
  if ("response" in parsed) return parsed.response;

  const { id } = await params;

  if (!isUuid(id)) return err(404, "NOT_FOUND", "العنصر غير موجود");
  try {
    const result = await submitAttempt(id, auth.user.id, parsed.data.answers, parsed.data.attemptId);
    return ok(result, { status: 201 });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
