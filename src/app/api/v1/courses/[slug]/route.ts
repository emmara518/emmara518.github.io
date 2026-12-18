import { err, ok } from "@/lib/http";
import { getSessionUser } from "@/lib/auth";
import { getCourseBySlug, getCourseCurriculum } from "@/lib/services/catalog.service";
import { hasActiveSubscription } from "@/lib/services/billing.service";

/**
 * Public course payload — catalog facts and the curriculum OUTLINE only.
 *
 * Paid content (lesson text, youtube ids, file links) never appears in this
 * response, for anyone. It is served by ./content/route.ts, which checks the
 * subscription on the server and answers 403 for everyone else. Keeping the
 * fields out of this route entirely means there is no "null for guests" shape
 * to get wrong later: a guest cannot read a lesson body out of the API at all.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const course = await getCourseBySlug(slug);
  if (!course || course.status !== "published") {
    return err(404, "COURSE_NOT_FOUND", "الكورس غير موجود");
  }

  const user = await getSessionUser();
  const owned = user ? await hasActiveSubscription(user.id, course.id) : false;
  const curriculum = await getCourseCurriculum(course.id);

  return ok({
    course: {
      id: course.id,
      slug: course.slug,
      title: course.title,
      summary: course.summary,
      description: course.description,
      priceCents: course.priceCents,
      gradeName: course.gradeName,
      stageName: course.stageName,
      subjectName: course.subjectName,
      teacherName: course.teacherName,
    },
    owned,
    contentLocked: !owned,
    /** Where the paid payload lives; this route never carries it. */
    contentEndpoint: `/api/v1/courses/${course.slug}/content`,
    lessons: curriculum.lessons.map((l) => ({
      id: l.id,
      title: l.title,
      isFreePreview: l.isFreePreview,
      unlocked: owned || l.isFreePreview,
      videosCount: l.videos.length,
      durationSec: l.videos.reduce((s, v) => s + v.durationSec, 0),
      videos: l.videos.map((v) => ({
        id: v.id,
        title: v.title,
        durationSec: v.durationSec,
        sortOrder: v.sortOrder,
        // The free-preview lesson is the public hook, so its embed id is public
        // too. Every paid lesson answers null here.
        youtubeVideoId: owned || l.isFreePreview ? v.youtubeVideoId : null,
      })),
    })),
    files: curriculum.files
      .filter((f) => owned || f.isFreePreview)
      .map((f) => ({
        id: f.id,
        title: f.title,
        kind: f.kind,
        sizeBytes: f.sizeBytes,
        isFreePreview: f.isFreePreview,
      })),
    filesCount: curriculum.files.length,
    exams: curriculum.exams,
  });
}
