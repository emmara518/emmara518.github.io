import { requireApiUser } from "@/lib/auth";
import { ADMIN_ROLES, can } from "@/lib/rbac";
import { authError, err, ok, parseJson } from "@/lib/http";
import { toEnvelope } from "@/lib/errors";
import { z } from "zod";
import { setLessonPrepaid } from "@/lib/services/essay-admin.service";

const schema = z.object({
  isPrepaid: z.boolean(),
  prepaidPriceCents: z.coerce.number().int().min(0).default(0),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status);
  if (!can(auth.user.role, "admin:write")) return err(403, "FORBIDDEN", "لا تملك صلاحية التعديل");
  const { id } = await params;
  const parsed = await parseJson(request, schema);
  if ("response" in parsed) return parsed.response;
  try {
    return ok(await setLessonPrepaid(auth.user, id, parsed.data));
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
