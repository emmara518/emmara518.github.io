import { z } from "zod";
import { requireApiUser } from "@/lib/auth";
import { ADMIN_ROLES, can } from "@/lib/rbac";
import { err, ok, parseJson } from "@/lib/http";
import { issueTemporaryPassword, markResetDelivered } from "@/lib/services/password-reset.service";
import { toEnvelope } from "@/lib/errors";

const schema = z.object({ action: z.enum(["issue", "delivered"]) });

/**
 * `issue` mints a temporary password and returns it ONCE, in this response only.
 * `delivered` records that the admin passed it to the student.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return err(auth.status, "UNAUTHENTICATED", "منطقة إدارية");
  if (!can(auth.user.role, "admin:write")) return err(403, "FORBIDDEN", "لا تملك صلاحية التعديل");

  const parsed = await parseJson(request, schema);
  if ("response" in parsed) return parsed.response;
  const { id } = await params;

  try {
    if (parsed.data.action === "issue") return ok(await issueTemporaryPassword(id));
    return ok(await markResetDelivered(id));
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
