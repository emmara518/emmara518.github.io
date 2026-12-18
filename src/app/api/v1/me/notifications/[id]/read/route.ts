import { requireApiUser } from "@/lib/auth";
import { err, ok } from "@/lib/http";
import { markNotificationRead } from "@/lib/services/dashboard.service";
import { authError } from "@/lib/http";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser();
  if (!("user" in auth)) return authError(auth.status);
  const { id } = await params;
  const result = await markNotificationRead(auth.user.id, id);
  return ok(result);
}
