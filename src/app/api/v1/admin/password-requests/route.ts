import { requireApiUser } from "@/lib/auth";
import { ADMIN_ROLES } from "@/lib/rbac";
import { err, ok } from "@/lib/http";
import { listPasswordResetRequests } from "@/lib/services/password-reset.service";
import { toEnvelope } from "@/lib/errors";
import { authError } from "@/lib/http";

/** "I forgot my password" requests, newest first. */
export async function GET() {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status, "منطقة إدارية");
  try {
    return ok({ requests: await listPasswordResetRequests() });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
