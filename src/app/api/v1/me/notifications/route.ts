import { requireApiUser } from "@/lib/auth";
import { err, ok } from "@/lib/http";
import { markAllNotificationsRead, getUserNotifications } from "@/lib/services/dashboard.service";
import { authError } from "@/lib/http";

export async function GET() {
  const auth = await requireApiUser();
  if (!("user" in auth)) return authError(auth.status);
  const notifications = await getUserNotifications(auth.user.id, 50);
  return ok({ notifications });
}

export async function PATCH() {
  const auth = await requireApiUser();
  if (!("user" in auth)) return authError(auth.status);
  const result = await markAllNotificationsRead(auth.user.id);
  return ok(result);
}
