import { requireApiUser } from "@/lib/auth";
import { ADMIN_ROLES, can } from "@/lib/rbac";
import { authError, err, ok, parseJson } from "@/lib/http";
import { z } from "zod";
import { toEnvelope } from "@/lib/errors";
import { createCenter, listCentersAdmin } from "@/lib/services/centers.service";

const centerSchema = z.object({
  name: z.string().trim().min(2, "الاسم قصير جداً").max(120),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  address: z.string().trim().max(200).optional().or(z.literal("")),
  managerName: z.string().trim().max(120).optional().or(z.literal("")),
  discountPercent: z.coerce.number().int().min(0).max(100).default(0),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

export async function GET() {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status);
  try {
    return ok({ centers: await listCentersAdmin() });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}

export async function POST(request: Request) {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status);
  if (!can(auth.user.role, "admin:write")) return err(403, "FORBIDDEN", "لا تملك صلاحية الإضافة");

  const parsed = await parseJson(request, centerSchema);
  if ("response" in parsed) return parsed.response;

  try {
    const center = await createCenter(auth.user, parsed.data);
    return ok({ center }, { status: 201 });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
