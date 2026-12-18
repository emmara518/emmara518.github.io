import { requireApiUser } from "@/lib/auth";
import { ADMIN_ROLES } from "@/lib/rbac";
import { authError, err, ok } from "@/lib/http";
import { toEnvelope } from "@/lib/errors";
import { listForumPostsAdmin, type ForumView } from "@/lib/services/forum-admin.service";

const VIEWS: ForumView[] = ["published", "deleted", "approved"];

/** GET /api/v1/admin/community/posts?view=published|deleted|approved */
export async function GET(request: Request) {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status);

  const raw = new URL(request.url).searchParams.get("view") ?? "published";
  const view = (VIEWS.includes(raw as ForumView) ? raw : "published") as ForumView;

  try {
    return ok({ view, posts: await listForumPostsAdmin(view) });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
