import { and, asc, count, desc, eq, ilike, inArray, sql } from "drizzle-orm";
import { db, ensureDbReady } from "@/db";
import { cached } from "@/lib/cache";
import {
  academicStages,
  courseCategories,
  grades,
  subjects,
  courses,
  lessons,
  videos,
  courseFiles,
  exams,
  examQuestions,
  assignments,
  questionBank,
  users,
} from "@/db/schema";

/** Catalog & curriculum read models. SQL lives ONLY here (never in pages/routes). */

export type CourseCardModel = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  priceCents: number;
  priceBeforeDiscountCents: number | null;
  coverImageUrl: string | null;
  gradeName: string;
  stageName: string;
  subjectName: string;
  subjectSlug: string;
  categoryId: string | null;
  teacherName: string;
  lessonsCount: number;
  totalSeconds: number;
};

export async function listStagesWithGrades() {
  return cached("stages:with-grades", Number(process.env.CATALOG_CACHE_MS || 5000), listStagesWithGradesUncached);
}

async function listStagesWithGradesUncached() {
  await ensureDbReady();
  const stages = await db.select().from(academicStages).orderBy(asc(academicStages.sortOrder));
  const gradeRows = await db.select().from(grades).orderBy(asc(grades.sortOrder));
  return stages.map((s) => ({ ...s, grades: gradeRows.filter((g) => g.stageId === s.id) }));
}

export async function listGrades() {
  await ensureDbReady();
  return db.select().from(grades).orderBy(asc(grades.sortOrder));
}

export async function listSubjects() {
  await ensureDbReady();
  return db.select().from(subjects).orderBy(asc(subjects.name));
}

export async function listCourses(filters?: {
  gradeSlug?: string;
  subjectSlug?: string;
  q?: string;
}): Promise<CourseCardModel[]> {
  // The catalog is the hottest read on the platform (every visitor, every
  // page view). One short-lived cache entry per filter combination turns a
  // burst of identical reads into a single query.
  const key = `catalog:${filters?.gradeSlug ?? ""}|${filters?.subjectSlug ?? ""}|${filters?.q ?? ""}`;
  const ttl = Number(process.env.CATALOG_CACHE_MS || 5000);
  if (ttl > 0) return cached(key, ttl, () => listCoursesUncached(filters));
  return listCoursesUncached(filters);
}

async function listCoursesUncached(filters?: {
  gradeSlug?: string;
  subjectSlug?: string;
  q?: string;
}): Promise<CourseCardModel[]> {
  await ensureDbReady();
  const where = [eq(courses.status, "published")];
  if (filters?.gradeSlug) where.push(eq(grades.slug, filters.gradeSlug));
  if (filters?.subjectSlug) where.push(eq(subjects.slug, filters.subjectSlug));
  if (filters?.q) where.push(ilike(courses.title, `%${filters.q}%`));

  const rows = await db
    .select({
      id: courses.id,
      slug: courses.slug,
      title: courses.title,
      summary: courses.summary,
      priceCents: courses.priceCents,
      priceBeforeDiscountCents: courses.priceBeforeDiscountCents,
      coverImageUrl: courses.coverImageUrl,
      gradeName: grades.name,
      stageName: academicStages.name,
      subjectName: subjects.name,
      subjectSlug: subjects.slug,
      categoryId: courses.categoryId,
      teacherName: users.name,
    })
    .from(courses)
    .innerJoin(grades, eq(courses.gradeId, grades.id))
    .innerJoin(academicStages, eq(grades.stageId, academicStages.id))
    .innerJoin(subjects, eq(courses.subjectId, subjects.id))
    .innerJoin(users, eq(courses.teacherId, users.id))
    .$dynamic()
    .where(and(...where))
    .orderBy(desc(courses.createdAt));

  const ids = rows.map((r) => r.id);
  if (ids.length === 0) return [];

  const lessonCounts = await db
    .select({ courseId: lessons.courseId, value: count() })
    .from(lessons)
    .where(inArray(lessons.courseId, ids))
    .groupBy(lessons.courseId);

  const secondSums = await db
    .select({
      courseId: lessons.courseId,
      value: sql<number>`COALESCE(sum(${videos.durationSec}), 0)::int`,
    })
    .from(videos)
    .innerJoin(lessons, eq(videos.lessonId, lessons.id))
    .where(inArray(lessons.courseId, ids))
    .groupBy(lessons.courseId);

  const countMap = new Map(lessonCounts.map((m) => [m.courseId, m.value]));
  const secondsMap = new Map(secondSums.map((m) => [m.courseId, m.value]));

  return rows.map((r) => ({
    ...r,
    lessonsCount: countMap.get(r.id) ?? 0,
    totalSeconds: secondsMap.get(r.id) ?? 0,
  }));
}

export async function featuredCourses(limit = 3) {
  const all = await listCourses();
  return all.slice(0, limit);
}

export async function getCourseBySlug(slug: string) {
  const rows = await db
    .select({
      id: courses.id,
      slug: courses.slug,
      title: courses.title,
      summary: courses.summary,
      description: courses.description,
      priceCents: courses.priceCents,
      priceBeforeDiscountCents: courses.priceBeforeDiscountCents,
      haveCertificate: courses.haveCertificate,
      updatedAt: courses.updatedAt,
      status: courses.status,
      gradeId: courses.gradeId,
      gradeName: grades.name,
      stageName: academicStages.name,
      subjectName: subjects.name,
      subjectId: courses.subjectId,
      teacherName: users.name,
      requireSequentialProgress: courses.requireSequentialProgress,
      coverImageUrl: courses.coverImageUrl,
      createdAt: courses.createdAt,
    })
    .from(courses)
    .innerJoin(grades, eq(courses.gradeId, grades.id))
    .innerJoin(academicStages, eq(grades.stageId, academicStages.id))
    .innerJoin(subjects, eq(courses.subjectId, subjects.id))
    .innerJoin(users, eq(courses.teacherId, users.id))
    .where(eq(courses.slug, slug))
    .limit(1);
  return rows[0] ?? null;
}

export async function getCourseCurriculum(courseId: string) {
  // Lessons, files and exams are independent reads: one round trip each in
  // parallel instead of three in series. Videos need the lesson ids, so they
  // stay a second (single) round trip.
  const [lessonRows, fileRows, examRows] = await Promise.all([
    db.select().from(lessons).where(eq(lessons.courseId, courseId)).orderBy(asc(lessons.sortOrder)),
    db.select().from(courseFiles).where(eq(courseFiles.courseId, courseId)),
    db
      .select({
        id: exams.id,
        title: exams.title,
        durationMin: exams.durationMin,
        type: exams.type,
        questionsCount: count(examQuestions.id),
      })
      .from(exams)
      .leftJoin(examQuestions, eq(examQuestions.examId, exams.id))
      .where(and(eq(exams.courseId, courseId), eq(exams.isPublished, true)))
      .groupBy(exams.id)
      .orderBy(asc(exams.sortOrder), desc(exams.createdAt)),
  ]);

  const videoRows = lessonRows.length
    ? await db
        .select()
        .from(videos)
        .where(
          inArray(
            videos.lessonId,
            lessonRows.map((l) => l.id),
          ),
        )
        .orderBy(asc(videos.sortOrder))
    : [];

  return {
    lessons: lessonRows.map((l) => ({
      ...l,
      videos: videoRows.filter((v) => v.lessonId === l.id),
    })),
    files: fileRows,
    exams: examRows,
  };
}

/**
 * Course counters shown as pills on the course page (reference parity:
 * videos_count / exams_count / hms_count / books_count / total_videos_duration /
 * total_questions_quantity).
 */
export async function courseStats(courseId: string) {
  const [videoAgg, examAgg, assignmentAgg, fileAgg, questionAgg] = await Promise.all([
    db
      .select({ count: count(), seconds: sql<number>`COALESCE(sum(${videos.durationSec}), 0)::int` })
      .from(videos)
      .innerJoin(lessons, eq(videos.lessonId, lessons.id))
      .where(eq(lessons.courseId, courseId)),
    db.select({ count: count() }).from(exams).where(and(eq(exams.courseId, courseId), eq(exams.isPublished, true))),
    db.select({ count: count() }).from(assignments).where(eq(assignments.courseId, courseId)),
    db.select({ count: count() }).from(courseFiles).where(eq(courseFiles.courseId, courseId)),
    db.select({ count: count() }).from(questionBank).where(eq(questionBank.courseId, courseId)),
  ]);

  return {
    videosCount: Number(videoAgg[0]?.count ?? 0),
    totalVideosDuration: Number(videoAgg[0]?.seconds ?? 0),
    examsCount: Number(examAgg[0]?.count ?? 0),
    assignmentsCount: Number(assignmentAgg[0]?.count ?? 0),
    filesCount: Number(fileAgg[0]?.count ?? 0),
    questionsCount: Number(questionAgg[0]?.count ?? 0),
  };
}

/** total question count helper used by services */
export async function getPublishedCourseIds(): Promise<string[]> {
  const rows = await db
    .select({ id: courses.id })
    .from(courses)
    .where(eq(courses.status, "published"));
  return rows.map((r) => r.id);
}

export type CategoryGroup = {
  id: string;
  name: string;
  slug: string;
  kind: string;
  priceCents: number | null;
  courses: CourseCardModel[];
};

/**
 * The reference's year page lists subscription categories, not courses: each
 * card carries the category name and how many courses sit under it, and the
 * courses open inside the card. Categories with no published course in this
 * grade are dropped — the reference shows only the ones that hold something.
 */
export async function listCourseCategories(gradeSlug: string): Promise<CategoryGroup[]> {
  const all = await listCourses({ gradeSlug });
  await ensureDbReady();
  const rows = await db
    .select({
      id: courseCategories.id,
      name: courseCategories.name,
      slug: courseCategories.slug,
      kind: courseCategories.kind,
      priceCents: courseCategories.priceCents,
      sortOrder: courseCategories.sortOrder,
    })
    .from(courseCategories)
    .where(eq(courseCategories.isActive, true))
    .orderBy(courseCategories.sortOrder);

  const grouped = rows.map((c) => ({ ...c, courses: all.filter((x) => x.categoryId === c.id) }));

  /* A course that sits in no active category is not lost: it goes under
     «كورسات أخرى», the bucket the reference has too. Without this the year page
     rendered a single empty card while six published courses existed. */
  const known = new Set(rows.map((r) => r.id));
  const loose = all.filter((x) => !x.categoryId || !known.has(x.categoryId));
  if (loose.length > 0) {
    grouped.push({
      id: "other",
      name: "كورسات أخرى",
      slug: "other",
      kind: "other",
      priceCents: null,
      sortOrder: 9_999,
      courses: loose,
    });
  }

  return grouped;
}
