import { requireApiUser } from "@/lib/auth";
import { ADMIN_ROLES } from "@/lib/rbac";
import { err, isUuid } from "@/lib/http";
import { getPaymentRequestScreenshot } from "@/lib/services/payment-requests.service";
import { getObject } from "@/lib/storage";

/** Serves a payment-proof screenshot to authenticated staff only. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser(ADMIN_ROLES);
  if (!("user" in auth)) return err(auth.status, auth.status === 401 ? "UNAUTHENTICATED" : "FORBIDDEN", "صلاحيات الإدارة مطلوبة");
  const { id } = await params;

  if (!isUuid(id)) return err(404, "NOT_FOUND", "العنصر غير موجود");

  const row = await getPaymentRequestScreenshot(id);
  if (!row) return err(404, "REQUEST_NOT_FOUND", "الطلب غير موجود");

  const key = row.screenshotKey;
  if (!key.startsWith("/uploads/proofs/")) return err(400, "BAD_STORAGE_KEY", "مفتاح تخزين غير صالح");

  const stored = await getObject(key);
  if (!stored) return err(404, "SCREENSHOT_MISSING", "الصورة غير موجودة");
  return new Response(new Uint8Array(stored.bytes), {
    headers: { "Content-Type": stored.mime, "Cache-Control": "private, no-store" },
  });
}
