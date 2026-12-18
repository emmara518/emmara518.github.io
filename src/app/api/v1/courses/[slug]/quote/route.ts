import { eq } from "drizzle-orm";
import { db } from "@/db";
import { courses } from "@/db/schema";
import { requireApiUser } from "@/lib/auth";
import { err, ok } from "@/lib/http";
import { quotePurchase } from "@/lib/services/billing.service";
import { toEnvelope } from "@/lib/errors";

/**
 * The price the student will actually pay, with the coupon and their wallet
 * balance — read by the confirmation dialog before anything is charged.
 */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const auth = await requireApiUser();
  if (!("user" in auth)) return err(auth.status, "UNAUTHENTICATED", "يجب تسجيل الدخول أولًا");

  const { slug } = await params;
  const rows = await db.select({ id: courses.id }).from(courses).where(eq(courses.slug, slug)).limit(1);
  if (!rows[0]) return err(404, "COURSE_NOT_FOUND", "الكورس غير موجود");

  const coupon = new URL(request.url).searchParams.get("coupon") ?? undefined;
  try {
    return ok(await quotePurchase(auth.user.id, rows[0].id, coupon || undefined));
  } catch (e) {
    const envelope = toEnvelope(e);
    return err(envelope.status, envelope.code, envelope.message);
  }
}
