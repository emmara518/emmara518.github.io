import { requireApiUser } from "@/lib/auth";
import { ADMIN_ROLES } from "@/lib/rbac";
import { authError, err, ok } from "@/lib/http";
import { toEnvelope } from "@/lib/errors";
import { listVideoStatsAdmin } from "@/lib/services/admin-analytics.service";

export async function GET() {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status);
  try {
    return ok({ videos: await listVideoStatsAdmin() });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
