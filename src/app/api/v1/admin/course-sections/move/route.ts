import { requireApiUser } from "@/lib/auth";
import { ADMIN_ROLES, can } from "@/lib/rbac";
import { authError, err, ok, parseJson } from "@/lib/http";
import { toEnvelope } from "@/lib/errors";
import { z } from "zod";
import { moveCourseSections } from "@/lib/services/course-structure.service";

const moveSchema = z.object({
  fromCourseId: z.string().uuid(),
  toCourseId: z.string().uuid(),
  sectionIds: z.array(z.string().uuid()).min(1, "اختر مجموعة واحدة على الأقل"),
  mode: z.enum(["move", "copy"]).default("move"),
});

export async function POST(request: Request) {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status);
  if (!can(auth.user.role, "admin:write")) return err(403, "FORBIDDEN", "لا تملك صلاحية نقل المجموعات");
  const parsed = await parseJson(request, moveSchema);
  if ("response" in parsed) return parsed.response;
  try {
    return ok(await moveCourseSections(auth.user, parsed.data));
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
