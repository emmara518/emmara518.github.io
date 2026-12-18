import { requireApiUser } from "@/lib/auth";
import { ADMIN_ROLES, can } from "@/lib/rbac";
import { err, ok, parseJson } from "@/lib/http";
import { assignmentCreateSchema } from "@/lib/contracts";
import { createAssignment, listAssignmentsAdmin } from "@/lib/services/assignments.service";
import { toEnvelope } from "@/lib/errors";
import { authError } from "@/lib/http";

export async function GET() {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status, "منطقة إدارية");
  const assignments = await listAssignmentsAdmin();
  return ok({ assignments });
}

export async function POST(request: Request) {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status, "منطقة إدارية");
  if (!can(auth.user.role, "admin:write")) return err(403, "FORBIDDEN", "لا تملك صلاحية الإنشاء");

  const parsed = await parseJson(request, assignmentCreateSchema);
  if ("response" in parsed) return parsed.response;

  try {
    const created = await createAssignment(auth.user, parsed.data);
    return ok(created, { status: 201 });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
