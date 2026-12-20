import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getLearningRoom } from "@/lib/services/dashboard.service";
import { ServiceError } from "@/lib/errors";
import { LessonRoom } from "@/components/lesson-room";

export const metadata: Metadata = { title: "غرفة التعلم" };

export default async function LearningRoomPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ lesson?: string }>;
}) {
  const { slug } = await params;
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=/dashboard/courses/${slug}`);

  let room;
  try {
    room = await getLearningRoom(user, slug);
  } catch (e) {
    if (e instanceof ServiceError) {
      if (e.code === "COURSE_NOT_PUBLISHED") {
        return (
          <div className="mx-auto max-w-lg space-y-4 py-16 text-center">
            <h1 className="type-page-title text-ink">الكورس لسه مش منشور</h1>
            <p className="text-sm leading-7 text-muted">
              اشتراكك محفوظ، والكورس هيفتح تلقائيًا أول ما المستر ينشره. لو محتاج حاجة دلوقتي كلّم الإدارة.
            </p>
            <a href="/dashboard/courses" className="inline-flex h-11 items-center rounded-[12px] border border-line px-6 text-sm font-bold text-ink">
              رجوع لكورساتي
            </a>
          </div>
        );
      }
      if (e.code === "COURSE_NOT_FOUND") notFound();
    }
    throw e;
  }

  const sp = await searchParams;
  const lessonIndex = Number(sp.lesson ?? "0");

  let initialVideoId: string | null = null;
  const requested = room.lessons[lessonIndex - 1];
  /* The URL may name a lesson this student cannot open. The room then opens the
     first free lesson, and it has to say so: before, ?lesson=3 quietly showed
     lesson 1 with no word about the lock. */
  /* Two ways a URL can name a lesson the student cannot open: the lesson exists
     but is locked, or the number is past the end of the course. Both have to
     answer — a number past the end used to fall through silently and show the
     free lesson as if it were the one asked for. */
  const lockedLesson = !requested
    ? lessonIndex >= 1
      ? { title: "", number: lessonIndex, missing: true }
      : null
    : !requested.unlocked
      ? { title: requested.title, number: lessonIndex, missing: false }
      : null;
  let shownLesson: number | null = null;
  if (requested?.unlocked && requested.videos[0]?.youtubeVideoId) {
    initialVideoId = requested.videos[0].id;
    shownLesson = lessonIndex;
  }
  if (!initialVideoId) {
    room.lessons.forEach((l, i) => {
      if (initialVideoId) return;
      const first = l.videos.find((v) => v.youtubeVideoId);
      if (l.unlocked && first) {
        initialVideoId = first.id;
        shownLesson = i + 1;
      }
    });
  }

  return (
    <LessonRoom
      room={room}
      initialVideoId={initialVideoId}
      lockedLesson={lockedLesson}
      shownLesson={lockedLesson ? shownLesson : null}
      courseSlug={slug}
    />
  );
}
