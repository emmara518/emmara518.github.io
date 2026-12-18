import { requireApiUser } from "@/lib/auth";
import { ADMIN_ROLES, can } from "@/lib/rbac";
import { authError, err, ok, parseJson } from "@/lib/http";
import { z } from "zod";
import { toEnvelope } from "@/lib/errors";
import { replaceCenterCard } from "@/lib/services/centers.service";

const schema = z.object({
  code: z.string().trim().min(4, "كود الكارت الجديد مطلوب").max(60),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status);
  if (!can(auth.user.role, "admin:write")) return err(403, "FORBIDDEN", "لا تملك صلاحية استبدال الكروت");

  const { id } = await params;
  const parsed = await parseJson(request, schema);
  if ("response" in parsed) return parsed.response;

  try {
    const result = await replaceCenterCard(auth.user, id, parsed.data.code);
    return ok({ replaced: true, ...result });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
