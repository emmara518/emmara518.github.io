import { eq } from "drizzle-orm";
import { db } from "@/db";
import { courseFiles } from "@/db/schema";
import { requireApiUser } from "@/lib/auth";
import { isAdminRole } from "@/lib/rbac";
import { err, isUuid } from "@/lib/http";
import { hasActiveSubscription } from "@/lib/services/billing.service";
import { getObject } from "@/lib/storage";
import { authError } from "@/lib/http";

/**
 * Gated file delivery — the storage contract in action.
 * Files resolve from storage_key under public/. Access = free preview
 * or active subscription or staff. Swap the fs reader for an S3 adapter later;
 * nothing about the contract changes.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser();
  if (!("user" in auth)) return authError(auth.status);
  const { id } = await params;

  if (!isUuid(id)) return err(404, "NOT_FOUND", "العنصر غير موجود");

  const rows = await db.select().from(courseFiles).where(eq(courseFiles.id, id)).limit(1);
  const file = rows[0];
  if (!file) return err(404, "FILE_NOT_FOUND", "الملف غير موجود");

  if (!file.isFreePreview && !isAdminRole(auth.user.role)) {
    const enrolled = await hasActiveSubscription(auth.user.id, file.courseId);
    if (!enrolled) return err(403, "NOT_ENROLLED", "هذا الملف متاح لمشتركي الكورس");
  }

  if (!file.storageKey.startsWith("/uploads/")) {
    return err(400, "BAD_STORAGE_KEY", "مفتاح تخزين غير صالح");
  }
  const stored = await getObject(file.storageKey);
  if (!stored) {
    return err(404, "FILE_NOT_UPLOADED", "عقد الملف جاهز — تُرفع النسخة الفعلية ضمن استيراد المحتوى");
  }

  const filename = encodeURIComponent(file.title);
  return new Response(new Uint8Array(stored.bytes), {
    headers: {
      "Content-Type": stored.mime,
      "Content-Disposition": `attachment; filename*=UTF-8''${filename}`,
      "Cache-Control": "private, no-store",
    },
  });
}
