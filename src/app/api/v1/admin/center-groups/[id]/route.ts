import { requireApiUser } from "@/lib/auth";
import { ADMIN_ROLES, can } from "@/lib/rbac";
import { authError, err, ok, parseJson } from "@/lib/http";
import { z } from "zod";
import { toEnvelope } from "@/lib/errors";
import { deleteCenterGroup, updateCenterGroup } from "@/lib/services/centers.service";

const patchSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  gradeId: z.string().uuid().nullable().optional(),
  teacherName: z.string().trim().max(120).nullable().optional(),
  scheduleNote: z.string().trim().max(200).nullable().optional(),
  capacity: z.coerce.number().int().min(0).max(1000).optional(),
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
    return ok(await updateCenterGroup(auth.user, id, parsed.data));
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status);
  if (!["admin"].includes(auth.user.role)) return err(403, "FORBIDDEN", "لا تملك صلاحية الحذف");

  const { id } = await params;
  try {
    return ok(await deleteCenterGroup(auth.user, id));
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
