import { requireApiUser } from "@/lib/auth";
import { ADMIN_ROLES, can } from "@/lib/rbac";
import { authError, err, ok, parseJson } from "@/lib/http";
import { toEnvelope } from "@/lib/errors";
import { z } from "zod";
import { updateEssayQuestion } from "@/lib/services/essay-admin.service";

const patchSchema = z.object({
  prompt: z.string().trim().min(5).max(2000).optional(),
  maxScore: z.coerce.number().int().min(1).max(100).optional(),
  subjectId: z.string().uuid().nullable().optional(),
  examId: z.string().uuid().nullable().optional(),
  reviewDueAt: z.string().datetime().nullable().optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status);
  if (!can(auth.user.role, "admin:write")) return err(403, "FORBIDDEN", "لا تملك صلاحية التعديل");
  const { id } = await params;
  const parsed = await parseJson(request, patchSchema);
  if ("response" in parsed) return parsed.response;
  if (Object.keys(parsed.data).length === 0) return err(400, "BAD_REQUEST", "لا توجد تعديلات");
  try {
    return ok(await updateEssayQuestion(auth.user, id, parsed.data));
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
