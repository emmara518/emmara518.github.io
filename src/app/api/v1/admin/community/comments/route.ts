import { requireApiUser } from "@/lib/auth";
import { ADMIN_ROLES } from "@/lib/rbac";
import { authError, err, ok } from "@/lib/http";
import { toEnvelope } from "@/lib/errors";
import { listForumCommentsAdmin } from "@/lib/services/forum-admin.service";

/** GET /api/v1/admin/community/comments — every admin-team reply across all posts. */
export async function GET() {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status);
  try {
    return ok({ comments: await listForumCommentsAdmin() });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
