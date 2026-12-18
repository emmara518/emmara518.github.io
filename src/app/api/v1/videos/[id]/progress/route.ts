import { requireApiUser } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { err, ok, parseJson, isUuid } from "@/lib/http";
import { progressSchema } from "@/lib/contracts";
import { markVideoProgress } from "@/lib/services/dashboard.service";
import { toEnvelope } from "@/lib/errors";
import { authError } from "@/lib/http";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser();
  if (!("user" in auth)) return authError(auth.status);
  if (!can(auth.user.role, "progress:write")) return err(403, "FORBIDDEN", "لا تملك هذه الصلاحية");

  const parsed = await parseJson(request, progressSchema);
  if ("response" in parsed) return parsed.response;

  const { id } = await params;

  if (!isUuid(id)) return err(404, "NOT_FOUND", "العنصر غير موجود");
  if (parsed.data.videoId !== id) return err(422, "MISMATCH", "معرّف الفيديو غير متطابق");

  try {
    const result = await markVideoProgress(auth.user.id, id, parsed.data.watchedSeconds, parsed.data.completed);
    return ok(result);
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
