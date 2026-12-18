import { requireApiUser } from "@/lib/auth";
import { ADMIN_ROLES } from "@/lib/rbac";
import { authError, err, ok } from "@/lib/http";
import { toEnvelope } from "@/lib/errors";
import { listSessionsAdmin } from "@/lib/services/essay-admin.service";

/** GET /api/v1/admin/sessions/revocations?state=revoked|all */
export async function GET(request: Request) {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status);
  const state = new URL(request.url).searchParams.get("state") ?? "revoked";
  try {
    return ok({ sessions: await listSessionsAdmin(state === "revoked") });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
