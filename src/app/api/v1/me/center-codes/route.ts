import { requireApiUser } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { err, ok, parseJson } from "@/lib/http";
import { toEnvelope } from "@/lib/errors";
import { z } from "zod";
import { listMyCenterCodeUses, redeemCenterCode } from "@/lib/services/center-codes.service";

const redeemSchema = z.object({
  code: z.string().trim().min(1, "اكتب الكود").max(30),
});

export async function GET() {
  const auth = await requireApiUser();
  if (!("user" in auth)) return err(auth.status, "UNAUTHENTICATED", "سجل الدخول مطلوب");
  try {
    return ok({ uses: await listMyCenterCodeUses(auth.user.id) });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}

export async function POST(request: Request) {
  const auth = await requireApiUser();
  if (!("user" in auth)) return err(auth.status, "UNAUTHENTICATED", "سجل الدخول مطلوب");
  if (!can(auth.user.role, "wallet:use")) return err(403, "FORBIDDEN", "غير مسموح لك بتفعيل الأكواد");

  const parsed = await parseJson(request, redeemSchema);
  if ("response" in parsed) return parsed.response;

  try {
    return ok(await redeemCenterCode(auth.user.id, parsed.data.code));
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
