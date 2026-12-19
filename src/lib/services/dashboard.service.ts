import { hasObject } from "@/lib/storage";
import { and, asc, desc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  users,
  courses,
  grades,
  subjects,
  lessons,
  videos,
  subscriptions,
  studentProgress,
  exams,
  examAttempts,
  examOpens,
  watchEvents,
  notifications,
} from "@/db/schema";
import { ServiceError } from "../errors";
import { listInvoices, getWalletSummary, hasActiveSubscription } from "./billing.service";
import { getCourseBySlug, getCourseCurriculum } from "./catalog.service";
import { listMyAttempts } from "./exams.service";
import type { SessionUser } from "../auth";

/** Student dashboard & learning room read models. */

/** The single most useful thing the student should do next — computed, never mocked. */
export type NextAction =
  | {
      kind: "lesson";
      courseSlug: string;
      courseTitle: string;
      lessonTitle: string;
      videoTitle: string | null;
      /** 1-based lesson position for deep-linking the learning room (?lesson=N). */
      lessonIndex: number;
      href: string;
    }
  | {
      kind: "exam";
      examId: string;
      examTitle: string;
      courseTitle: string;
      href: string;
    };

export type DashboardActivity = {
  id: string;
  kind: "lesson" | "exam" | "enrolled" | "notification";
  title: string;
  meta: string | null;
  at: Date;
};

export async function getNextAction(
  user: SessionUser,
  enrollments: { courseId: string; slug: string; title: string }[],
): Promise<NextAction | null> {
  if (enrollments.length === 0) return null;
  const courseIds = enrollments.map((e) => e.courseId);

  const [videoRows, progressRows] = await Promise.all([
    db
      .select({
        id: videos.id,
        title: videos.title,
        lessonId: lessons.id,
        lessonTitle: lessons.title,
        courseSlug: courses.slug,
        courseTitle: courses.title,
      })
      .from(videos)
      .innerJoin(lessons, eq(videos.lessonId, lessons.id))
      .innerJoin(courses, eq(lessons.courseId, courses.id))
      .where(inArray(lessons.courseId, courseIds))
      .orderBy(asc(lessons.sortOrder), asc(videos.sortOrder)),
    db
      .select({
        videoId: studentProgress.videoId,
        completedAt: studentProgress.completedAt,
        updatedAt: studentProgress.updatedAt,
      })
      .from(studentProgress)
      .where(and(eq(studentProgress.userId, user.id), inArray(studentProgress.courseId, courseIds))),
  ]);

  const progressByVideo = new Map(progressRows.map((p) => [p.videoId, p]));

  // Group curriculum rows per course, order-stable, with 1-based lesson positions.
  const slugToCourseId = new Map(enrollments.map((e) => [e.slug, e.courseId]));
  const perCourse = new Map<string, { rows: typeof videoRows; lessonPositions: Map<string, number> }>();
  for (const cid of courseIds) perCourse.set(cid, { rows: [], lessonPositions: new Map() });
  for (const v of videoRows) {
    const cid = slugToCourseId.get(v.courseSlug);
    const bucket = cid ? perCourse.get(cid) : undefined;
    if (!bucket) continue;
    if (!bucket.lessonPositions.has(v.lessonId)) {
      bucket.lessonPositions.set(v.lessonId, bucket.lessonPositions.size + 1);
    }
    bucket.rows.push(v);
  }

  type IncompleteHit = {
    video: (typeof videoRows)[number];
    lessonIndex: number;
    updatedAt: Date | null;
  };
  const firstIncompleteByCourse = new Map<string, IncompleteHit>();
  let resume: IncompleteHit | null = null;

  for (const cid of courseIds) {
    const bucket = perCourse.get(cid);
    if (!bucket) continue;
    for (const v of bucket.rows) {
      const p = progressByVideo.get(v.id);
      if (p?.completedAt) continue;
      const hit: IncompleteHit = {
        video: v,
        lessonIndex: bucket.lessonPositions.get(v.lessonId) ?? 1,
        updatedAt: p?.updatedAt ?? null,
      };
      firstIncompleteByCourse.set(cid, hit); // first incomplete wins per course
      // Resume point = watched-but-unfinished video touched most recently.
      if (p && (!resume || (hit.updatedAt !== null && resume.updatedAt !== null && hit.updatedAt > resume.updatedAt))) {
        resume = hit;
      }
      break;
    }
  }

  const chosen =
    resume ??
    enrollments.map((e) => firstIncompleteByCourse.get(e.courseId)).find((h): h is IncompleteHit => Boolean(h));
  if (chosen) {
    return {
      kind: "lesson",
      courseSlug: chosen.video.courseSlug,
      courseTitle: chosen.video.courseTitle,
      lessonTitle: chosen.video.lessonTitle,
      videoTitle: chosen.video.title,
      lessonIndex: chosen.lessonIndex,
      href: `/dashboard/courses/${chosen.video.courseSlug}?lesson=${chosen.lessonIndex}`,
    };
  }

  // All lessons complete → point to an available exam of the enrolled courses.
  const examRow = await db
    .select({ id: exams.id, title: exams.title, courseTitle: courses.title })
    .from(exams)
    .innerJoin(courses, eq(exams.courseId, courses.id))
    .where(and(eq(exams.isPublished, true), inArray(exams.courseId, courseIds)))
    .orderBy(asc(exams.sortOrder), desc(exams.createdAt))
    .limit(1);
  if (examRow[0]) {
    return {
      kind: "exam",
      examId: examRow[0].id,
      examTitle: examRow[0].title,
      courseTitle: examRow[0].courseTitle,
      href: `/dashboard/exams/${examRow[0].id}`,
    };
  }
  return null;
}

async function buildRecentActivity(
  user: SessionUser,
  enrollments: { id: string; title: string; startsAt: Date }[],
  limit = 5,
) {
  const [doneVideos, attemptRows, notifRows] = await Promise.all([
    db
      .select({
        id: studentProgress.id,
        at: studentProgress.completedAt,
        videoTitle: videos.title,
        lessonTitle: lessons.title,
        courseTitle: courses.title,
      })
      .from(studentProgress)
      .innerJoin(videos, eq(studentProgress.videoId, videos.id))
      .innerJoin(lessons, eq(videos.lessonId, lessons.id))
      .innerJoin(courses, eq(studentProgress.courseId, courses.id))
      .where(and(eq(studentProgress.userId, user.id), isNotNull(studentProgress.completedAt)))
      .orderBy(desc(studentProgress.completedAt))
      .limit(8),
    db
      .select({
        id: examAttempts.id,
        at: sql<Date>`COALESCE(${examAttempts.submittedAt}, ${examAttempts.startedAt})::timestamptz`,
        score: examAttempts.score,
        totalMarks: examAttempts.totalMarks,
        examTitle: exams.title,
      })
      .from(examAttempts)
      .innerJoin(exams, eq(examAttempts.examId, exams.id))
      // Archived exams drop out of the activity feed: their attempts are
      // unopenable history, not something the student can act on.
      .where(
        and(
          eq(examAttempts.userId, user.id),
          eq(exams.isPublished, true),
          isNotNull(examAttempts.submittedAt),
        ),
      )
      .orderBy(desc(examAttempts.submittedAt))
      .limit(5),
    db
      .select({
        id: notifications.id,
        at: notifications.createdAt,
        title: notifications.title,
        body: notifications.body,
        kind: notifications.kind,
      })
      .from(notifications)
      .where(eq(notifications.userId, user.id))
      .orderBy(desc(notifications.createdAt))
      .limit(6),
  ]);

  type Item = DashboardActivity;
  const items: Item[] = [
    ...doneVideos
      .filter((v): v is typeof v & { at: Date } => v.at !== null)
      .map((v) => {
        // Avoid "Lesson X — Lesson X (part 1)" duplication when titles match.
        const title =
          v.videoTitle === v.lessonTitle || v.videoTitle.startsWith(v.lessonTitle)
            ? v.videoTitle
            : `${v.lessonTitle} — ${v.videoTitle}`;
        return {
          id: v.id,
          kind: "lesson" as const,
          title,
          meta: v.courseTitle,
          at: v.at,
        };
      }),
    ...attemptRows.map((a) => ({
      id: a.id,
      kind: "exam" as const,
      title: a.examTitle,
      meta: `النتيجة ${a.score}/${a.totalMarks}`,
      at: a.at,
    })),
    ...enrollments.map((e) => ({
      id: e.id,
      kind: "enrolled" as const,
      title: `الاشتراك في «${e.title}»`,
      meta: null,
      at: e.startsAt,
    })),
    // Exam-result notifications duplicate attempt entries above — skip them.
    ...notifRows
      .filter((n) => n.kind !== "exam")
      .map((n) => ({ id: n.id, kind: "notification" as const, title: n.title, meta: n.body || null, at: n.at })),
  ];

  // `at` can come back as a string from the COALESCE in the attempts query, so
  // sort on a real Date rather than assuming a Date instance.
  return items
    .slice()
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
    .slice(0, limit);
}

/** Active enrollments with per-course video progress — shared by dashboard + sub-pages. */
export async function listMyEnrollments(user: SessionUser) {
  const enrollments = await db
    .select({
      id: subscriptions.id,
      startsAt: subscriptions.startsAt,
      courseId: courses.id,
      slug: courses.slug,
      title: courses.title,
      summary: courses.summary,
      gradeName: grades.name,
      subjectName: subjects.name,
    })
    .from(subscriptions)
    .innerJoin(courses, eq(subscriptions.courseId, courses.id))
    .innerJoin(grades, eq(courses.gradeId, grades.id))
    .innerJoin(subjects, eq(courses.subjectId, subjects.id))
    .where(and(eq(subscriptions.userId, user.id), eq(subscriptions.status, "active")))
    .orderBy(desc(subscriptions.startsAt));

  // Progress per enrolled course in two grouped queries. The previous version
  // ran two queries per course inside a loop (an N+1): a student with six
  // courses paid twelve extra round trips on every dashboard load.
  const progressByCourse = new Map<string, { total: number; completed: number }>();
  const courseIds = enrollments.map((e) => e.courseId);
  if (courseIds.length) {
    const [totalRows, doneRows] = await Promise.all([
      db
        .select({ courseId: lessons.courseId, n: sql<number>`count(*)::int` })
        .from(videos)
        .innerJoin(lessons, eq(videos.lessonId, lessons.id))
        .where(inArray(lessons.courseId, courseIds))
        .groupBy(lessons.courseId),
      db
        .select({ courseId: studentProgress.courseId, n: sql<number>`count(*)::int` })
        .from(studentProgress)
        .where(
          and(
            eq(studentProgress.userId, user.id),
            inArray(studentProgress.courseId, courseIds),
            isNotNull(studentProgress.completedAt),
          ),
        )
        .groupBy(studentProgress.courseId),
    ]);
    for (const row of totalRows) {
      progressByCourse.set(row.courseId, { total: Number(row.n), completed: 0 });
    }
    for (const row of doneRows) {
      const current = progressByCourse.get(row.courseId) ?? { total: 0, completed: 0 };
      current.completed = Number(row.n);
      progressByCourse.set(row.courseId, current);
    }
  }

  return enrollments.map((e) => ({
    ...e,
    progress: progressByCourse.get(e.courseId) ?? { total: 0, completed: 0 },
  }));
}

export async function getRecentActivity(user: SessionUser, limit = 5) {
  const enrollments = await listMyEnrollments(user);
  return buildRecentActivity(
    user,
    enrollments.map((e) => ({ id: e.id, title: e.title, startsAt: e.startsAt })),
    limit,
  );
}

export async function getStudentDashboard(user: SessionUser) {
  const enrollments = await listMyEnrollments(user);

  const progressByCourse = new Map<string, { total: number; completed: number }>();
  for (const e of enrollments) progressByCourse.set(e.courseId, e.progress);

  const [wallet, invoiceRows, attempts, notifs, upcomingExams, identityRow] = await Promise.all([
    getWalletSummary(user.id),
    listInvoices(user.id, 6),
    listMyAttempts(user.id),
    db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, user.id))
      .orderBy(desc(notifications.createdAt))
      .limit(6),
    enrollments.length
      ? db
          .select({
            id: exams.id,
            title: exams.title,
            durationMin: exams.durationMin,
            courseTitle: courses.title,
            courseSlug: courses.slug,
          })
          .from(exams)
          .innerJoin(courses, eq(exams.courseId, courses.id))
          .where(
            and(
              eq(exams.isPublished, true),
              inArray(
                exams.courseId,
                enrollments.map((e) => e.courseId),
              ),
            ),
          )
          .orderBy(asc(exams.sortOrder), desc(exams.createdAt))
          .limit(6)
      : Promise.resolve([]),
    db.select({ phone: users.phone }).from(users).where(eq(users.id, user.id)).limit(1),
  ]);

  // Real attempt status per listed exam (few rows per student — aggregate in JS).
  const examAttemptsByExam = new Map<string, { attemptsCount: number; bestScore: number; bestTotal: number }>();
  const [attemptRows, nextAction, recentActivity] = await Promise.all([
    upcomingExams.length
      ? db
          .select({
            examId: examAttempts.examId,
            score: examAttempts.score,
            totalMarks: examAttempts.totalMarks,
          })
          .from(examAttempts)
          .where(
            and(
              eq(examAttempts.userId, user.id),
              inArray(
                examAttempts.examId,
                upcomingExams.map((x) => x.id),
              ),
            ),
          )
      : Promise.resolve([] as { examId: string; score: number; totalMarks: number }[]),
    getNextAction(user, enrollments.map((e) => ({ courseId: e.courseId, slug: e.slug, title: e.title }))),
    buildRecentActivity(
      user,
      enrollments.map((e) => ({ id: e.id, title: e.title, startsAt: e.startsAt })),
    ),
  ]);

  for (const a of attemptRows) {
    const cur = examAttemptsByExam.get(a.examId);
    if (!cur) {
      examAttemptsByExam.set(a.examId, { attemptsCount: 1, bestScore: a.score, bestTotal: a.totalMarks });
    } else {
      cur.attemptsCount += 1;
      if (a.score > cur.bestScore) {
        cur.bestScore = a.score;
        cur.bestTotal = a.totalMarks;
      }
    }
  }

  const totals = Array.from(progressByCourse.values()).reduce(
    (acc, p) => ({ total: acc.total + p.total, completed: acc.completed + p.completed }),
    { total: 0, completed: 0 },
  );

  /* Real counters for «احصائياتك علي المنصة» — three reads in one round trip. */
  const [watchAgg, openAgg, doneAgg] = await Promise.all([
    db
      .select({
        /* Sum of real positions, each capped by the video it belongs to. */
        minutes: sql<number>`coalesce(floor(sum(least(${studentProgress.watchedSeconds}, ${videos.durationSec})) / 60), 0)::int`,
        views: sql<number>`coalesce(sum(${studentProgress.viewCount}), 0)::int`,
      })
      .from(studentProgress)
      .innerJoin(videos, eq(videos.id, studentProgress.videoId))
      .where(eq(studentProgress.userId, user.id)),
    db.select({ n: sql<number>`count(*)::int` }).from(examOpens).where(eq(examOpens.userId, user.id)),
    db
      .select({
        n: sql<number>`count(*)::int`,
        avg: sql<number>`coalesce(round(avg(case when ${examAttempts.totalMarks} > 0 then ${examAttempts.score} * 100.0 / ${examAttempts.totalMarks} end)), 0)::int`,
      })
      .from(examAttempts)
      .where(and(eq(examAttempts.userId, user.id), isNotNull(examAttempts.submittedAt))),
  ]);

  return {
    enrollments: enrollments.map((e) => ({
      ...e,
      progress: progressByCourse.get(e.courseId) ?? { total: 0, completed: 0 },
    })),
    wallet,
    invoices: invoiceRows,
    attempts,
    notifications: notifs,
    upcomingExams: upcomingExams.map((x) => ({
      ...x,
      status: examAttemptsByExam.get(x.id) ?? null,
    })),
    nextAction,
    recentActivity,
    /* The identity card needs the phone number, which SessionUser does not
       carry — read from the same users row the session points at. */
    identity: {
      name: user.name,
      email: user.email,
      phone: identityRow[0]?.phone ?? null,
      avatarUrl: user.avatarUrl,
    },
    stats: {
      coursesCount: enrollments.length,
      videosCompleted: totals.completed,
      avgProgress:
        totals.total > 0 ? Math.round((totals.completed / totals.total) * 100) : 0,
      examsCount: attempts.length,
      /* The reference's «احصائياتك علي المنصة» counters, from real rows:
         minutes and views from student_progress, exam opens from exam_opens,
         finished exams and their average from submitted attempts. */
      minutesWatched: Number(watchAgg[0]?.minutes ?? 0),
      videoViews: Number(watchAgg[0]?.views ?? 0),
      examOpens: Number(openAgg[0]?.n ?? 0),
      examCompletions: Number(doneAgg[0]?.n ?? 0),
      avgScore: Number(doneAgg[0]?.avg ?? 0),
    },
  };
}

export async function getLearningRoom(user: SessionUser, slug: string) {
  const course = await getCourseBySlug(slug);
  if (!course) throw new ServiceError(404, "COURSE_NOT_FOUND", "الكورس غير موجود");
  // A course that exists but is not published is NOT a 404: the student may
  // already be subscribed to it, and the page must say so in words.
  if (course.status !== "published") {
    throw new ServiceError(409, "COURSE_NOT_PUBLISHED", "الكورس لسه مش منشور");
  }
  // These three reads are independent — run them together instead of one
  // round trip after another (the learning room was eight serial queries).
  const [enrolled, curriculum, progressRows] = await Promise.all([
    hasActiveSubscription(user.id, course.id),
    getCourseCurriculum(course.id),
    db
      .select()
      .from(studentProgress)
      .where(and(eq(studentProgress.userId, user.id), eq(studentProgress.courseId, course.id))),
  ]);

  const progressMap = new Map(progressRows.map((p) => [p.videoId, p]));

  /* Sequential guard: when the course requires it, a video only becomes
     playable after the previous one (in global order) is completed.
     View limits: maxViews=null means unlimited, otherwise remaining = max - count. */
  const flatOrdered = curriculum.lessons.flatMap((l) => l.videos);
  const seqLockedIds = new Set<string>();
  if (course.requireSequentialProgress) {
    let prevCompleted = true;
    for (const v of flatOrdered) {
      if (!prevCompleted) seqLockedIds.add(v.id);
      prevCompleted = progressMap.get(v.id)?.completedAt != null;
    }
  }

  const lessonsModel = curriculum.lessons.map((l) => {
    const unlocked = enrolled || l.isFreePreview;
    return {
      id: l.id,
      title: l.title,
      isFreePreview: l.isFreePreview,
      unlocked,
      videos: l.videos.map((v) => {
        const progress = progressMap.get(v.id);
        const viewsLeft =
          v.maxViews != null ? Math.max(0, v.maxViews - (progress?.viewCount ?? 0)) : null;
        const sequenceLocked = seqLockedIds.has(v.id);
        const playable = unlocked && !sequenceLocked && (viewsLeft == null || viewsLeft > 0);
        const lockReason: string | null = !unlocked
          ? "enroll"
          : sequenceLocked
            ? "sequence"
            : viewsLeft != null && viewsLeft <= 0
              ? "views"
              : null;
        return {
          id: v.id,
          title: v.title,
          youtubeVideoId: playable ? v.youtubeVideoId : null,
          durationSec: v.durationSec,
          /* Progress rows survive a lapsed subscription. Showing them to an
             account that is not enrolled told a non-subscriber "أكملت 2 من 10"
             and "20%" — numbers from a period it no longer has access to, on a
             preview page that is supposed to show only the free lesson. Not
             enrolled means no progress. */
          completed: enrolled ? progress?.completedAt != null : false,
          watchedSeconds: enrolled ? (progress?.watchedSeconds ?? 0) : 0,
          viewCount: enrolled ? (progress?.viewCount ?? 0) : 0,
          viewsLeft,
          lockReason,
        };
      }),
    };
  });

  const totalVideos = lessonsModel.reduce((s, l) => s + l.videos.length, 0);
  const completedVideos = lessonsModel.reduce(
    (s, l) => s + l.videos.filter((v) => v.completed).length,
    0,
  );

  return {
    course: {
      id: course.id,
      slug: course.slug,
      title: course.title,
      gradeName: course.gradeName,
      subjectName: course.subjectName,
      teacherName: course.teacherName,
      requireSequentialProgress: course.requireSequentialProgress,
    },
    enrolled,
    lessons: lessonsModel,
    exams: curriculum.exams,
    /* A file row whose bytes were never uploaded is not offered: the download
       link led to a JSON 404 the student could not read. */
    files: await onlyUploaded(
      enrolled ? curriculum.files : curriculum.files.filter((f) => f.isFreePreview),
    ),
    stats: {
      totalVideos,
      completedVideos,
      percent: totalVideos > 0 ? Math.round((completedVideos / totalVideos) * 100) : 0,
    },
  };
}

export async function markVideoProgress(
  userId: string,
  videoId: string,
  watchedSeconds: number,
  completed: boolean,
) {
  const videoRows = await db
    .select({
      id: videos.id,
      courseId: lessons.courseId,
      isFreePreview: lessons.isFreePreview,
      durationSec: videos.durationSec,
    })
    .from(videos)
    .innerJoin(lessons, eq(videos.lessonId, lessons.id))
    .where(eq(videos.id, videoId))
    .limit(1);
  const video = videoRows[0];
  if (!video) throw new ServiceError(404, "VIDEO_NOT_FOUND", "الفيديو غير موجود");

  if (!video.isFreePreview) {
    const enrolled = await hasActiveSubscription(userId, video.courseId);
    if (!enrolled) throw new ServiceError(403, "NOT_ENROLLED", "اشترك في الكورس لمتابعة هذا الدرس");
  }

  /* The watched time is the student's real position in the video, so it can
     never exceed the video itself. Without this clamp a client could report
     (or a seed could carry) more seconds than the video is long — the 39-minute
     reading on the statistics screen came from a row holding 900s of a 720s
     video. It never goes backwards either: a later partial report must not
     erase what was already watched. */
  const reported = Math.max(0, Math.round(Number(watchedSeconds) || 0));
  const capped = video.durationSec > 0 ? Math.min(reported, video.durationSec) : reported;

  const before = await db
    .select({ watchedSeconds: studentProgress.watchedSeconds })
    .from(studentProgress)
    .where(and(eq(studentProgress.userId, userId), eq(studentProgress.videoId, videoId)))
    .limit(1);

  await db
    .insert(studentProgress)
    .values({
      userId,
      courseId: video.courseId,
      videoId,
      watchedSeconds: capped,
      completedAt: completed ? new Date() : null,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [studentProgress.userId, studentProgress.videoId],
      set: {
        watchedSeconds: sql`greatest(${studentProgress.watchedSeconds}, ${capped})`,
        completedAt: completed ? new Date() : undefined,
        updatedAt: new Date(),
      },
    });

  const delta = Math.max(0, capped - (before[0]?.watchedSeconds ?? 0));
  if (delta > 0) {
    await db.insert(watchEvents).values({
      userId,
      videoId,
      courseId: video.courseId,
      kind: completed ? "complete" : "progress",
      watchedSeconds: delta,
    });
  }

  return { videoId, completed };
}

/** Counts one view each time the student opens a video, enforcing maxViews. */
export async function recordVideoView(userId: string, videoId: string) {
  const videoRows = await db
    .select({
      id: videos.id,
      courseId: lessons.courseId,
      isFreePreview: lessons.isFreePreview,
      maxViews: videos.maxViews,
    })
    .from(videos)
    .innerJoin(lessons, eq(videos.lessonId, lessons.id))
    .where(eq(videos.id, videoId))
    .limit(1);
  const video = videoRows[0];
  if (!video) throw new ServiceError(404, "VIDEO_NOT_FOUND", "الفيديو غير موجود");

  // Enrolment check and the current progress row are independent — one round trip.
  const [enrolled, existingRows] = await Promise.all([
    video.isFreePreview ? Promise.resolve(true) : hasActiveSubscription(userId, video.courseId),
    db
      .select()
      .from(studentProgress)
      .where(and(eq(studentProgress.userId, userId), eq(studentProgress.videoId, videoId)))
      .limit(1),
  ]);
  if (!enrolled) throw new ServiceError(403, "NOT_ENROLLED", "اشترك في الكورس لمتابعة هذا الدرس");
  const existing = existingRows[0];

  if (existing && video.maxViews != null && existing.viewCount >= video.maxViews) {
    throw new ServiceError(403, "VIEW_LIMIT_REACHED", "انتهت عدد المشاهدات المتاحة لهذا الفيديو");
  }

  await db
    .insert(studentProgress)
    .values({
      userId,
      courseId: video.courseId,
      videoId,
      viewCount: 1,
      lastViewedAt: new Date(),
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [studentProgress.userId, studentProgress.videoId],
      set: {
        viewCount: sql`${studentProgress.viewCount} + 1`,
        lastViewedAt: new Date(),
        updatedAt: new Date(),
      },
    });

  // The event log the statistics read. student_progress keeps the running
  // totals; this keeps every open, so a screen can count opens honestly.
  await db.insert(watchEvents).values({
    userId,
    videoId,
    courseId: video.courseId,
    kind: "open",
  });

  return { videoId, viewsLeft: video.maxViews != null ? video.maxViews - ((existing?.viewCount ?? 0) + 1) : null };
}

export async function markAllNotificationsRead(userId: string) {
  const rows = await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)))
    .returning({ id: notifications.id });
  return { marked: rows.length };
}

export async function markNotificationRead(userId: string, notificationId: string) {
  const rows = await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(
      and(
        eq(notifications.id, notificationId),
        eq(notifications.userId, userId),
        isNull(notifications.readAt),
      ),
    )
    .returning({ id: notifications.id });
  return { read: rows.length };
}

export async function getUserNotifications(userId: string, limit = 50) {
  return db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt))
    .limit(limit);
}

/** Keeps only the course files whose bytes actually exist in storage. */
async function onlyUploaded<T extends { storageKey: string }>(files: T[]): Promise<T[]> {
  const checks = await Promise.all(files.map((f) => hasObject(f.storageKey)));
  return files.filter((_, i) => checks[i]);
}
