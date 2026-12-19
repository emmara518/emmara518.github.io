import { requireApiUser } from "@/lib/auth";
import { ADMIN_ROLES, can } from "@/lib/rbac";
import { err, ok, parseJson } from "@/lib/http";
import { z } from "zod";

const patchSchema = z.object({ isActive: z.boolean() });
import { archiveExamGroup, deleteExamGroup } from "@/lib/services/admin.service";
import { toEnvelope } from "@/lib/errors";
import { authError } from "@/lib/http";

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status);
  if (!["admin"].includes(auth.user.role)) return err(403, "FORBIDDEN", "لا تملك صلاحية الحذف");
  const { id } = await params;
  try {
    return ok(await deleteExamGroup(auth.user, id));
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
/** Archive or restore a group without deleting it or its exams. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status);
  if (!can(auth.user.role, "admin:write")) return err(403, "FORBIDDEN", "لا تملك صلاحية التعديل");
  const { id } = await params;
  const parsed = await parseJson(request, patchSchema);
  if ("response" in parsed) return parsed.response;
  try {
    return ok(await archiveExamGroup(auth.user, id, parsed.data.isActive));
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
