import { requireApiUser } from "@/lib/auth";
import { ADMIN_ROLES, can } from "@/lib/rbac";
import { authError, err, ok, parseJson } from "@/lib/http";
import { toEnvelope } from "@/lib/errors";
import { z } from "zod";
import { createCourseSection, listCourseSectionsAdmin } from "@/lib/services/course-structure.service";

const createSchema = z.object({
  courseId: z.string().uuid("اختر الكورس"),
  name: z.string().trim().min(2, "الاسم قصير جداً").max(80),
  description: z.string().trim().max(300).optional().or(z.literal("")),
  sortOrder: z.coerce.number().int().min(0).default(0),
});

export async function GET(request: Request) {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status);
  const courseId = new URL(request.url).searchParams.get("courseId") ?? undefined;
  try {
    return ok({ sections: await listCourseSectionsAdmin(courseId) });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}

export async function POST(request: Request) {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status);
  if (!can(auth.user.role, "admin:write")) return err(403, "FORBIDDEN", "لا تملك صلاحية إضافة المجموعات");
  const parsed = await parseJson(request, createSchema);
  if ("response" in parsed) return parsed.response;
  try {
    return ok({ section: await createCourseSection(auth.user, parsed.data) }, { status: 201 });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
