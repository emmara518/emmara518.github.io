import { requireApiUser } from "@/lib/auth";
import { ADMIN_ROLES, can } from "@/lib/rbac";
import { authError, err, ok, parseJson } from "@/lib/http";
import { toEnvelope } from "@/lib/errors";
import { z } from "zod";
import { createCenterCodes, listCenterCodesAdmin } from "@/lib/services/center-codes.service";

const createSchema = z.object({
  courseId: z.string().uuid(),
  centerName: z.string().trim().max(120).optional(),
  count: z.number().int().min(1).max(200).optional(),
  maxUses: z.number().int().min(1).max(500).optional(),
  expiresAt: z.string().datetime().optional().nullable(),
});

export async function GET() {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status);
  try {
    return ok({ codes: await listCenterCodesAdmin() });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}

export async function POST(request: Request) {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return authError(auth.status);
  if (!can(auth.user.role, "admin:write")) return err(403, "FORBIDDEN", "لا تملك صلاحية توليد الأكواد");

  const parsed = await parseJson(request, createSchema);
  if ("response" in parsed) return parsed.response;

  try {
    const codes = await createCenterCodes({
      courseId: parsed.data.courseId,
      centerName: parsed.data.centerName,
      count: parsed.data.count,
      maxUses: parsed.data.maxUses,
      expiresAt: parsed.data.expiresAt ? new Date(parsed.data.expiresAt) : null,
      createdBy: auth.user.id,
    });
    return ok({ codes }, { status: 201 });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
