import { requireApiUser } from "@/lib/auth";
import { ADMIN_ROLES, can } from "@/lib/rbac";
import { authError, err, ok, parseJson } from "@/lib/http";
import { z } from "zod";
import { toEnvelope } from "@/lib/errors";
import { createCenterGroup, listCenterGroupsAdmin } from "@/lib/services/centers.service";

const groupSchema = z.object({
  centerId: z.string().uuid(),
  name: z.string().trim().min(1, "اسم المجموعة مطلوب").max(120),
  gradeId: z.string().uuid().nullable().optional(),
  teacherName: z.string().trim().max(120).optional().or(z.literal("")),
  scheduleNote: z.string().trim().max(200).optional().or(z.literal("")),
  capacity: z.coerce.number().int().min(0).max(1000).default(0),
});

export async function GET() {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status);
  try {
    return ok({ groups: await listCenterGroupsAdmin() });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}

export async function POST(request: Request) {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status);
  if (!can(auth.user.role, "admin:write")) return err(403, "FORBIDDEN", "لا تملك صلاحية الإضافة");

  const parsed = await parseJson(request, groupSchema);
  if ("response" in parsed) return parsed.response;

  try {
    const group = await createCenterGroup(auth.user, parsed.data);
    return ok({ group }, { status: 201 });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
