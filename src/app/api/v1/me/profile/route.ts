import { requireApiUser } from "@/lib/auth";
import { authError, err, ok, parseJson } from "@/lib/http";
import { profileUpdateSchema } from "@/lib/contracts";
import { getOwnProfile, updateOwnProfile } from "@/lib/services/account.service";
import { toEnvelope } from "@/lib/errors";

/** بيانات الحساب الحالي — نفس الشكل اللي شاشة الإعدادات بتقراه. */
export async function GET() {
  const auth = await requireApiUser();
  if (!("user" in auth)) return authError(auth.status);
  try {
    return ok({ profile: await getOwnProfile(auth.user.id) });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}

/**
 * حفظ تعديلات الملف الشخصي (الاسم / البريد / الموبايل).
 * الجسم لازم يحتوي حقل واحد على الأقل — الجسم الفاضي 400 مش 200.
 */
export async function PUT(request: Request) {
  const auth = await requireApiUser();
  if (!("user" in auth)) return authError(auth.status);

  const parsed = await parseJson(request, profileUpdateSchema);
  if ("response" in parsed) return parsed.response;

  try {
    return ok({ profile: await updateOwnProfile(auth.user.id, parsed.data) });
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
