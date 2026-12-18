import { requireApiUser } from "@/lib/auth";
import { ADMIN_ROLES, can } from "@/lib/rbac";
import { authError, err, ok, parseJson } from "@/lib/http";
import { toEnvelope } from "@/lib/errors";
import { z } from "zod";
import { broadcastForumNotification, listForumNotificationsAdmin } from "@/lib/services/forum-admin.service";

const broadcastSchema = z.object({
  title: z.string().trim().min(3, "العنوان قصير جداً").max(120),
  body: z.string().trim().max(500).default(""),
  audience: z.enum(["post_authors", "all_students"]).default("post_authors"),
  postId: z.string().uuid().nullable().optional(),
});

export async function GET() {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status);
  try {
    return ok({ notifications: await listForumNotificationsAdmin() });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}

export async function POST(request: Request) {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status);
  if (!can(auth.user.role, "admin:write")) return err(403, "FORBIDDEN", "لا تملك صلاحية إرسال الإشعارات");

  const parsed = await parseJson(request, broadcastSchema);
  if ("response" in parsed) return parsed.response;

  try {
    return ok(await broadcastForumNotification(auth.user, parsed.data), { status: 201 });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
