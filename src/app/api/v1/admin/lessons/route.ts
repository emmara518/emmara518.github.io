import { requireApiUser } from "@/lib/auth";
import { ADMIN_ROLES, can } from "@/lib/rbac";
import { err, ok, parseJson } from "@/lib/http";
import { adminLessonCreateSchema } from "@/lib/contracts";
import { createLesson, listLessonsAdmin } from "@/lib/services/admin.service";
import { toEnvelope } from "@/lib/errors";
import { authError } from "@/lib/http";
import { revalidatePath } from "next/cache";

/** GET — every lesson with its course, used by the prepaid-lectures screen. */
export async function GET() {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status);

  try {
    return ok({ lessons: await listLessonsAdmin() });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}

export async function POST(request: Request) {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status);
  if (!can(auth.user.role, "admin:write")) return err(403, "FORBIDDEN", "لا تملك صلاحية إضافة درس");

  const parsed = await parseJson(request, adminLessonCreateSchema);
  if ("response" in parsed) return parsed.response;

  try {
    const created = await createLesson(auth.user, parsed.data);
    /* The catalogue and the home page are cached for a minute, so a new lesson
       left the course card showing the old count while the admin table and the
       course page already said the new one. */
    revalidatePath("/courses");
    revalidatePath("/");
    return ok({ lesson: created }, { status: 201 });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}