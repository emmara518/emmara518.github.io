import { err, ok } from "@/lib/http";
import { requireApiUser } from "@/lib/auth";
import { isAdminRole } from "@/lib/rbac";
import { getCourseBySlug, getCourseCurriculum } from "@/lib/services/catalog.service";
import { hasActiveSubscription } from "@/lib/services/billing.service";

/**
 * Paid course content: lesson text, video ids and file links.
 *
 * This is the only route that returns them, and it checks the subscription on
 * the server for every request. A visitor without an active subscription gets
 * 403 — not a payload with the sensitive fields blanked out, so a client cannot
 * mistake a refusal for "there is nothing here".
 */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const auth = await requireApiUser();
  if (!("user" in auth)) return err(auth.status, "UNAUTHENTICATED", "يجب تسجيل الدخول");

  const { slug } = await params;
  const course = await getCourseBySlug(slug);
  if (!course || course.status !== "published") {
    return err(404, "COURSE_NOT_FOUND", "الكورس غير موجود");
  }

  const enrolled = isAdminRole(auth.user.role) || (await hasActiveSubscription(auth.user.id, course.id));
  if (!enrolled) {
    return err(403, "NOT_ENROLLED", "هذا المحتوى متاح لمشتركي الكورس فقط");
  }

  const curriculum = await getCourseCurriculum(course.id);

  return ok({
    courseId: course.id,
    lessons: curriculum.lessons.map((l) => ({
      id: l.id,
      title: l.title,
      description: l.description,
      videos: l.videos.map((v) => ({
        id: v.id,
        title: v.title,
        durationSec: v.durationSec,
        youtubeVideoId: v.youtubeVideoId,
      })),
    })),
    files: curriculum.files.map((f) => ({
      id: f.id,
      title: f.title,
      kind: f.kind,
      sizeBytes: f.sizeBytes,
      isFreePreview: f.isFreePreview,
      downloadUrl: `/api/v1/files/${f.id}`,
    })),
  });
}
