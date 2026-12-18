import { requireApiUser } from "@/lib/auth";
import { ADMIN_ROLES } from "@/lib/rbac";
import { err, ok } from "@/lib/http";
import { listUsersAdmin } from "@/lib/services/admin.service";
import { authError } from "@/lib/http";

export async function GET() {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status, "منطقة إدارية");
  const users = await listUsersAdmin();
  return ok({ users });
}
