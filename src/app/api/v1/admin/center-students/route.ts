import { requireApiUser } from "@/lib/auth";
import { ADMIN_ROLES, can } from "@/lib/rbac";
import { authError, err, ok, parseJson } from "@/lib/http";
import { z } from "zod";
import { toEnvelope } from "@/lib/errors";
import { addCenterStudent, listCenterStudentsAdmin, updateCenterStudent } from "@/lib/services/centers.service";

const addSchema = z.object({
  centerId: z.string().uuid(),
  groupId: z.string().uuid().nullable().optional(),
  name: z.string().trim().min(3, "اسم الطالب قصير جداً").max(120),
  phone: z.string().trim().min(8, "رقم الهاتف غير صالح").max(20),
  email: z.string().trim().email("بريد إلكتروني غير صالح").optional().or(z.literal("")),
  password: z.string().min(8, "كلمة المرور 8 أحرف على الأقل").max(72),
  code: z.string().trim().min(4, "كود الكارت مطلوب").max(60),
});

const patchSchema = z.object({
  id: z.string().uuid(),
  groupId: z.string().uuid().nullable().optional(),
  status: z.enum(["active", "removed"]).optional(),
  notes: z.string().trim().max(300).optional(),
});

export async function GET() {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status);
  try {
    return ok({ students: await listCenterStudentsAdmin() });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}

export async function POST(request: Request) {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status);
  if (!can(auth.user.role, "admin:write")) return err(403, "FORBIDDEN", "لا تملك صلاحية الإضافة");

  const parsed = await parseJson(request, addSchema);
  if ("response" in parsed) return parsed.response;

  try {
    const student = await addCenterStudent(auth.user, parsed.data);
    return ok({ student }, { status: 201 });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}

export async function PATCH(request: Request) {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status);
  if (!can(auth.user.role, "admin:write")) return err(403, "FORBIDDEN", "لا تملك صلاحية التعديل");

  const parsed = await parseJson(request, patchSchema);
  if ("response" in parsed) return parsed.response;
  const { id, ...patch } = parsed.data;

  try {
    return ok(await updateCenterStudent(auth.user, id, patch));
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
