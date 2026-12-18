import { requireApiUser } from "@/lib/auth";
import { ADMIN_ROLES, can } from "@/lib/rbac";
import { authError, err, ok } from "@/lib/http";
import { toEnvelope } from "@/lib/errors";
import { moderatePost } from "@/lib/services/forum-admin.service";

/** POST /api/v1/admin/community/posts/:id/moderate  body: { action: "delete" | "restore" } */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status);
  if (!can(auth.user.role, "admin:write")) return err(403, "FORBIDDEN", "لا تملك صلاحية حذف المنشورات");

  const { id } = await params;
  let action: "delete" | "restore" = "delete";
  try {
    const body = (await request.json()) as { action?: string };
    action = body.action === "restore" ? "restore" : "delete";
  } catch {
    /* an empty body means delete */
  }

  try {
    return ok(await moderatePost(auth.user, id, action));
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
