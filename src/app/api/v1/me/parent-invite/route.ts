import { requireApiUser } from "@/lib/auth";
import { err, ok } from "@/lib/http";
import { getStudentInvite, regenerateStudentInvite } from "@/lib/services/parent-invite.service";
import { toEnvelope } from "@/lib/errors";

/** The student's own parent-link invite code. */
export async function GET() {
  const auth = await requireApiUser();
  if (!("user" in auth)) return err(auth.status, "UNAUTHENTICATED", "يجب تسجيل الدخول");
  if (auth.user.role !== "student") return err(403, "FORBIDDEN", "كود الدعوة متاح لحساب الطالب فقط");
  try {
    return ok(await getStudentInvite(auth.user.id));
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}

/** Issue a new code; every code shared before this stops working. */
export async function POST() {
  const auth = await requireApiUser();
  if (!("user" in auth)) return err(auth.status, "UNAUTHENTICATED", "يجب تسجيل الدخول");
  if (auth.user.role !== "student") return err(403, "FORBIDDEN", "كود الدعوة متاح لحساب الطالب فقط");
  try {
    return ok(await regenerateStudentInvite(auth.user.id));
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
