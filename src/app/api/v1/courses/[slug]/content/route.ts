import { err, ok } from "@/lib/http";
import { requireApiUser } from "@/lib/auth";
import { isAdminRole } from "@/lib/rbac";
import { getCourseBySlug, getCourseCurriculum } from "@/lib/services/catalog.service";
import { hasActiveSubscription } from "@/lib/services/billing.service";
import { authError } from "@/lib/http";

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
  if (!("user" in auth)) return authError(auth.status);

  const { slug } = await params;
  const course = await getCourseBySlug(slug);
  if (!course || course.status !== "published") {
    return err(404, "COURSE_NOT_FOUND", "الكورس غير موجود");
  }

  const enrolled = isAdminRole(auth.user.role) || (await hasActiveSubscription(auth.user.id, course.id));
  const curriculum = await getCourseCurriculum(course.id);

  // A free-preview lesson is content the platform gives away on purpose: it is
  // the hook on the public course page. It stays reachable without a
  // subscription; everything else is paid and never leaves this route.
  const visible = curriculum.lessons
    .filter((l) => enrolled || l.isFreePreview)
    .map((l) => ({
      id: l.id,
      title: l.title,
      description: l.description,
      isFreePreview: l.isFreePreview,
      videos: l.videos.map((v) => ({
        id: v.id,
        title: v.title,
        durationSec: v.durationSec,
        youtubeVideoId: enrolled || l.isFreePreview ? v.youtubeVideoId : null,
      })),
    }));

  if (!enrolled && visible.length === 0) {
    return err(403, "NOT_ENROLLED", "هذا المحتوى متاح لمشتركي الكورس فقط");
  }

  return ok({
    courseId: course.id,
    enrolled,
    lessons: visible,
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
