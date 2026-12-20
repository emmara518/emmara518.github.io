import { desc, eq, sql, and, isNotNull, isNull, gt } from "drizzle-orm";
import { db } from "@/db";
import {
  users,
  courses,
  grades,
  subjects,
  lessons,
  videos,
  courseFiles,
  questionBank,
  exams,
  examAttempts,
  orders,
  invoices,
  coupons,
  walletAccounts,
  subscriptions,
  communityPosts,
  communityReplies,
  communityGroups,
  communityGroupMembers,
  academicStages,
  auditLogs,
  paymentChannels,
  paymentChannelTypeEnum,
  examGroups,
  sessions,
} from "@/db/schema";
import { ServiceError } from "../errors";
import type { SessionUser } from "../auth";
import type { Role } from "../rbac";
import type { AdminCourseInput, CouponInput } from "../contracts";
import { TEST_ACCOUNT_IDS } from "@/lib/test-accounts";

/** Admin operations — every mutation writes an audit trail. */

async function audit(actor: SessionUser, action: string, entity: string, entityId: string | null, meta?: Record<string, unknown>) {
  await db.insert(auditLogs).values({ actorId: actor.id, action, entity, entityId, meta });
}

export async function getAdminOverview() {
  try {
    const [studentsCount] = await db
      .select({ value: sql<number>`count(*)::int` })
      .from(users)
      .where(eq(users.role, "student"));
    const [coursesCount] = await db
      .select({ value: sql<number>`count(*)::int` })
      .from(courses)
      .where(eq(courses.status, "published"));
    /* A test account's invoice is not revenue: the QA teams create real
       subscriptions on purpose, and one 250 EGP invoice from a test student
       would show up as money Mr. Mohamed earned. */
    const [revenue] = await db
      .select({ value: sql<number>`COALESCE(sum(${invoices.totalCents}),0)::int` })
      .from(invoices)
      .innerJoin(orders, eq(orders.id, invoices.orderId))
      .where(sql`${orders.userId} NOT IN ${TEST_ACCOUNT_IDS}`);
    const [subsCount] = await db
      .select({ value: sql<number>`count(*)::int` })
      .from(subscriptions)
      .where(eq(subscriptions.status, "active"));

    const revenueByMonth = await db
      .select({
        month: sql<string>`to_char(date_trunc('month', ${invoices.issuedAt}), 'YYYY-MM')`,
        total: sql<number>`COALESCE(sum(${invoices.totalCents}),0)::int`,
      })
      .from(invoices)
      .innerJoin(orders, eq(orders.id, invoices.orderId))
      .where(sql`${orders.userId} NOT IN ${TEST_ACCOUNT_IDS}`)
      .groupBy(sql`date_trunc('month', ${invoices.issuedAt})`)
      .orderBy(sql`date_trunc('month', ${invoices.issuedAt})`);

    const recentOrders = await db
      .select({
        id: orders.id,
        totalCents: orders.totalCents,
        status: orders.status,
        createdAt: orders.createdAt,
        studentName: users.name,
        courseTitle: courses.title,
      })
      .from(orders)
      .innerJoin(users, eq(orders.userId, users.id))
      .innerJoin(courses, eq(orders.courseId, courses.id))
      .orderBy(desc(orders.createdAt))
      .limit(8);

    const recentAudit = await db
      .select({
        id: auditLogs.id,
        action: auditLogs.action,
        entity: auditLogs.entity,
        createdAt: auditLogs.createdAt,
        actorName: users.name,
      })
      .from(auditLogs)
      .leftJoin(users, eq(auditLogs.actorId, users.id))
      .orderBy(desc(auditLogs.createdAt))
      .limit(8);

    return {
      stats: {
        students: Number(studentsCount?.value ?? 0),
        publishedCourses: Number(coursesCount?.value ?? 0),
        revenueCents: Number(revenue?.value ?? 0),
        activeSubscriptions: Number(subsCount?.value ?? 0),
      },
      revenueByMonth: revenueByMonth || [],
      recentOrders: recentOrders || [],
      recentAudit: recentAudit || [],
    };
  } catch (err) {
    console.error("[admin.service] getAdminOverview error:", err);
    return {
      stats: {
        students: 0,
        publishedCourses: 0,
        revenueCents: 0,
        activeSubscriptions: 0,
      },
      revenueByMonth: [],
      recentOrders: [],
      recentAudit: [],
    };
  }
}

export async function listUsersAdmin() {
  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      phone: users.phone,
      role: users.role,
      isActive: users.isActive,
      createdAt: users.createdAt,
      balanceCents: sql<number>`COALESCE(${walletAccounts.balanceCents}, 0)`,
      enrolledCourseIds: sql<
        string[]
      >`COALESCE(array_agg(${subscriptions.courseId}) FILTER (WHERE ${subscriptions.courseId} IS NOT NULL), '{}')`,
    })
    .from(users)
    .leftJoin(walletAccounts, eq(walletAccounts.userId, users.id))
    .leftJoin(
      subscriptions,
      and(eq(subscriptions.userId, users.id), eq(subscriptions.status, "active")),
    )
    .groupBy(users.id, walletAccounts.balanceCents)
    .orderBy(desc(users.createdAt))
    .limit(500);
  return rows;
}

export async function setUserRole(actor: SessionUser, userId: string, role: Role) {
  if (actor.id === userId) throw new ServiceError(422, "SELF_ROLE", "لا يمكنك تغيير دورك بنفسك");
  await db.update(users).set({ role }).where(eq(users.id, userId));
  await audit(actor, "users.set_role", "users", userId, { role });
  return { userId, role };
}

export async function setUserActive(actor: SessionUser, userId: string, isActive: boolean) {
  if (actor.id === userId) throw new ServiceError(422, "SELF_LOCK", "لا يمكنك تعطيل حسابك بنفسك");
  await db.update(users).set({ isActive }).where(eq(users.id, userId));
  await audit(actor, isActive ? "users.activate" : "users.deactivate", "users", userId);
  return { userId, isActive };
}

export async function listCoursesAdmin() {
  return db
    .select({
      id: courses.id,
      slug: courses.slug,
      title: courses.title,
      summary: courses.summary,
      status: courses.status,
      priceCents: courses.priceCents,
      coverImageUrl: courses.coverImageUrl,
      requireSequentialProgress: courses.requireSequentialProgress,
      createdAt: courses.createdAt,
      gradeId: courses.gradeId,
      subjectId: courses.subjectId,
      gradeName: grades.name,
      subjectName: subjects.name,
      lessonsCount: sql<number>`(SELECT count(*)::int FROM ${lessons} WHERE ${lessons.courseId} = ${courses.id})`,
    })
    .from(courses)
    .innerJoin(grades, eq(courses.gradeId, grades.id))
    .innerJoin(subjects, eq(courses.subjectId, subjects.id))
    .orderBy(desc(courses.createdAt))
    .limit(100);
}

export async function createCourse(actor: SessionUser, input: AdminCourseInput) {
  const existing = await db.select({ id: courses.id }).from(courses).where(eq(courses.slug, input.slug)).limit(1);
  if (existing[0]) throw new ServiceError(409, "SLUG_TAKEN", "الرابط اللاتيني مستخدم بالفعل");

  // Validate the two foreign keys up front: a bad id used to surface as a 500.
  const grade = await db.select({ id: grades.id }).from(grades).where(eq(grades.id, input.gradeId)).limit(1);
  if (!grade[0]) throw new ServiceError(422, "INVALID_GRADE", "الصف الدراسي غير موجود");
  const subject = await db.select({ id: subjects.id }).from(subjects).where(eq(subjects.id, input.subjectId)).limit(1);
  if (!subject[0]) throw new ServiceError(422, "INVALID_SUBJECT", "المادة غير موجودة");
  const [created] = await db
    .insert(courses)
    .values({
      slug: input.slug,
      title: input.title,
      summary: input.summary,
      description: input.description,
      gradeId: input.gradeId,
      subjectId: input.subjectId,
      teacherId: actor.id,
      priceCents: Math.round(input.priceEgp * 100),
      status: "draft",
      coverImageUrl: input.coverUrl ? input.coverUrl : null,
      requireSequentialProgress: input.requireSequential ?? false,
    })
    .returning({ id: courses.id, slug: courses.slug });
  await audit(actor, "courses.create", "courses", created.id, { slug: created.slug });
  return created;
}

export async function setCourseStatus(actor: SessionUser, courseId: string, status: "draft" | "published" | "archived") {
  await db.update(courses).set({ status, updatedAt: new Date() }).where(eq(courses.id, courseId));
  await audit(actor, "courses.set_status", "courses", courseId, { status });
  return { courseId, status };
}

export async function listCouponsAdmin() {
  return db.select().from(coupons).orderBy(desc(coupons.createdAt)).limit(50);
}

export async function createCoupon(actor: SessionUser, input: CouponInput) {
  const code = input.code.toUpperCase();
  const kind = input.kind ?? "course_percent";
  const amountCents = input.amountEgp != null ? Math.round(input.amountEgp * 100) : null;

  if (kind === "wallet_balance" && (!amountCents || amountCents <= 0)) {
    throw new ServiceError(422, "AMOUNT_REQUIRED", "كود الرصيد يحتاج قيمة مبلغ بالجنيه");
  }
  if (kind === "course_percent" && input.amountEgp != null) {
    throw new ServiceError(422, "AMOUNT_NOT_ALLOWED", "كوبونات الكورسات تستخدم نسبة خصم فقط");
  }
  if (kind === "course_access") {
    if (!input.courseId) {
      throw new ServiceError(422, "COURSE_REQUIRED", "كود الاكسس يحتاج تحديد الكورس");
    }
    const courseRows = await db
      .select({ id: courses.id, status: courses.status, title: courses.title })
      .from(courses)
      .where(eq(courses.id, input.courseId))
      .limit(1);
    if (!courseRows[0]) throw new ServiceError(404, "COURSE_NOT_FOUND", "الكورس غير موجود");
  }

  const existing = await db.select({ id: coupons.id }).from(coupons).where(eq(coupons.code, code)).limit(1);
  if (existing[0]) throw new ServiceError(409, "COUPON_EXISTS", "كود الكوبون مستخدم بالفعل");
  const [created] = await db
    .insert(coupons)
    .values({
      code,
      kind,
      percentOff: kind === "course_percent" ? input.percentOff : 0,
      amountCents: kind === "wallet_balance" ? amountCents : null,
      courseId: kind === "course_access" ? (input.courseId ?? null) : null,
      maxUses: input.maxUses,
    })
    .returning({ id: coupons.id });
  await audit(actor, "coupons.create", "coupons", created.id, {
    code,
    kind,
    value:
      kind === "wallet_balance"
        ? amountCents
        : kind === "course_access"
          ? input.courseId
          : `${input.percentOff}%`,
  });
  return created;
}

export async function listOrdersAdmin() {
  return db
    .select({
      id: orders.id,
      totalCents: orders.totalCents,
      discountCents: orders.discountCents,
      status: orders.status,
      createdAt: orders.createdAt,
      studentName: users.name,
      studentEmail: users.email,
      courseTitle: courses.title,
    })
    .from(orders)
    .innerJoin(users, eq(orders.userId, users.id))
    .innerJoin(courses, eq(orders.courseId, courses.id))
    .orderBy(desc(orders.createdAt))
    .limit(50);
}

export async function listExamsAdmin() {
  return db
    .select({
      id: exams.id,
      title: exams.title,
      description: exams.description,
      type: exams.type,
      durationMin: exams.durationMin,
      groupId: exams.groupId,
      passingScore: exams.passingScore,
      maxAttempts: exams.maxAttempts,
      shuffleQuestions: exams.shuffleQuestions,
      showResultsImmediately: exams.showResultsImmediately,
      availableFrom: exams.availableFrom,
      availableUntil: exams.availableUntil,
      isPublished: exams.isPublished,
      isActive: exams.isActive,
      sortOrder: exams.sortOrder,
      courseTitle: courses.title,
      courseSlug: courses.slug,
      createdAt: exams.createdAt,
      attemptsCount: sql<number>`(SELECT count(*)::int FROM ${examAttempts} WHERE ${examAttempts.examId} = ${exams.id})`,
      avgScore: sql<number>`(SELECT COALESCE(avg(${examAttempts.score}), 0)::int FROM ${examAttempts} WHERE ${examAttempts.examId} = ${exams.id})`,
    })
    .from(exams)
    .innerJoin(courses, eq(exams.courseId, courses.id))
    .orderBy(exams.sortOrder, desc(exams.createdAt))
    .limit(100);
}

export async function createExamAdvanced(
  actor: SessionUser,
  input: {
    title: string;
    description?: string;
    courseId: string;
    groupId?: string | null;
    type: "graded" | "practice" | "quiz" | "surprise" | "final" | "diagnostic";
    durationMin: number;
    perQuestionSec?: number | null;
    maxAttempts?: number | null;
    passingScore: number;
    shuffleQuestions: boolean;
    showResultsImmediately: boolean;
    prerequisiteExamId?: string | null;
    availableFrom?: string | null;
    availableUntil?: string | null;
    isPublished: boolean;
  }
) {
  /* Publishing at creation skips the "no empty exam" rule that the PATCH path
     enforces, so it is refused — but the refusal has to happen BEFORE the insert.
     It used to run after it, which left an empty published exam in the table
     behind a 422 the admin never expected. */
  if (input.isPublished) {
    throw new ServiceError(
      422,
      "EXAM_HAS_NO_QUESTIONS",
      "الامتحان لسه من غير أسئلة — احفظه كمسودة، ضيف الأسئلة، وبعدها انشره",
    );
  }
  const [created] = await db
    .insert(exams)
    .values({
      title: input.title,
      description: input.description ?? "",
      courseId: input.courseId,
      groupId: input.groupId ?? null,
      type: input.type,
      durationMin: input.durationMin,
      perQuestionSec: input.perQuestionSec ?? null,
      maxAttempts: input.maxAttempts ?? null,
      passingScore: input.passingScore,
      shuffleQuestions: input.shuffleQuestions,
      showResultsImmediately: input.showResultsImmediately,
      prerequisiteExamId: input.prerequisiteExamId ?? null,
      availableFrom: input.availableFrom ? new Date(input.availableFrom) : null,
      availableUntil: input.availableUntil ? new Date(input.availableUntil) : null,
      isPublished: input.isPublished,
      isActive: true,
    })
    .returning({ id: exams.id, title: exams.title });
  await audit(actor, "exams.create", "exams", created.id, input);
  return created;
}

export async function listExamGroupsAdmin() {
  return db
    .select({
      id: examGroups.id,
      name: examGroups.name,
      description: examGroups.description,
      courseId: examGroups.courseId,
      courseTitle: courses.title,
      sortOrder: examGroups.sortOrder,
      isActive: examGroups.isActive,
      examsCount: sql<number>`(SELECT count(*)::int FROM ${exams} WHERE ${exams.groupId} = ${examGroups.id})`,
      createdAt: examGroups.createdAt,
    })
    .from(examGroups)
    .innerJoin(courses, eq(examGroups.courseId, courses.id))
    .orderBy(examGroups.sortOrder);
}

export async function createExamGroup(
  actor: SessionUser,
  input: { name: string; courseId: string; description?: string; sortOrder?: number }
) {
  const [created] = await db
    .insert(examGroups)
    .values({
      name: input.name,
      courseId: input.courseId,
      description: input.description ?? "",
      sortOrder: input.sortOrder ?? 0,
      isActive: true,
    })
    .returning({ id: examGroups.id, name: examGroups.name });
  await audit(actor, "exam_groups.create", "exam_groups", created.id, input);
  return created;
}

export async function deleteExamGroup(actor: SessionUser, id: string) {
  await db.delete(examGroups).where(eq(examGroups.id, id));
  await audit(actor, "exam_groups.delete", "exam_groups", id);
  return { id };
}

/** Archive instead of delete: the group leaves every list, the row and its
    exams stay, so a wrong call is one PATCH away from being undone. */
export async function archiveExamGroup(actor: SessionUser, id: string, isActive: boolean) {
  const [row] = await db
    .update(examGroups)
    .set({ isActive })
    .where(eq(examGroups.id, id))
    .returning({ id: examGroups.id, name: examGroups.name, isActive: examGroups.isActive });
  if (!row) throw new Error("المجموعة غير موجودة");
  await audit(actor, isActive ? "exam_groups.restore" : "exam_groups.archive", "exam_groups", id);
  return row;
}

/** Reorders any sortable admin entity to match the given id sequence. */
export async function reorderEntities(
  actor: SessionUser,
  entity: "videos" | "lessons" | "exams" | "stages" | "community_groups",
  ids: string[],
) {
  const table =
    entity === "videos"
      ? videos
      : entity === "lessons"
        ? lessons
        : entity === "exams"
          ? exams
          : entity === "stages"
            ? academicStages
            : communityGroups;
  for (let i = 0; i < ids.length; i++) {
    await db
      .update(table)
      .set({ sortOrder: i + 1 })
      .where(eq(table.id, ids[i]));
  }
  await audit(actor, `${entity}.reorder`, entity, null, { count: ids.length });
  return { entity, count: ids.length };
}

export async function updateVideoMeta(
  actor: SessionUser,
  videoId: string,
  patch: { maxViews?: number | null; title?: string; youtubeId?: string },
) {
  const set: Record<string, unknown> = {};
  if (patch.maxViews !== undefined) set.maxViews = patch.maxViews;
  if (patch.title !== undefined) set.title = patch.title;
  if (patch.youtubeId !== undefined) {
    set.youtubeVideoId = patch.youtubeId;
    // keep playlist ref consistent — direct uploads only
    set.youtubePlaylistId = null;
  }
  if (Object.keys(set).length === 0) throw new ServiceError(422, "EMPTY_PATCH", "لا توجد تعديلات");
  const [updated] = await db
    .update(videos)
    .set(set)
    .where(eq(videos.id, videoId))
    .returning({ id: videos.id });
  if (!updated) throw new ServiceError(404, "VIDEO_NOT_FOUND", "الفيديو غير موجود");
  await audit(actor, "videos.patch", "videos", videoId, set);
  return updated;
}

export async function updateLessonTitle(actor: SessionUser, lessonId: string, title: string) {
  const [updated] = await db
    .update(lessons)
    .set({ title })
    .where(eq(lessons.id, lessonId))
    .returning({ id: lessons.id });
  if (!updated) throw new ServiceError(404, "LESSON_NOT_FOUND", "الدرس غير موجود");
  await audit(actor, "lessons.rename", "lessons", lessonId, { title });
  return updated;
}

export async function createLesson(actor: SessionUser, input: { courseId: string; title: string; description?: string; isFreePreview?: boolean }) {
  const [created] = await db
    .insert(lessons)
    .values({
      courseId: input.courseId,
      title: input.title,
      description: input.description ?? "",
      isFreePreview: input.isFreePreview ?? false,
      sortOrder: await db
        .select({ max: sql<number>`COALESCE(max(sort_order), 0)` })
        .from(lessons)
        .where(eq(lessons.courseId, input.courseId))
        .then((r) => (r[0]?.max ?? 0) + 1),
    })
    .returning({ id: lessons.id, title: lessons.title, courseId: lessons.courseId, sortOrder: lessons.sortOrder });
  await audit(actor, "lessons.create", "lessons", created.id, input);
  return created;
}

export async function createVideo(actor: SessionUser, input: { lessonId: string; youtubeVideoId: string; title: string; durationSec?: number }) {
  const [created] = await db
    .insert(videos)
    .values({
      lessonId: input.lessonId,
      youtubeVideoId: input.youtubeVideoId,
      title: input.title,
      durationSec: input.durationSec ?? 0,
      sortOrder: await db
        .select({ max: sql<number>`COALESCE(max(sort_order), 0)` })
        .from(videos)
        .where(eq(videos.lessonId, input.lessonId))
        .then((r) => (r[0]?.max ?? 0) + 1),
    })
    .returning({ id: videos.id, title: videos.title, lessonId: videos.lessonId, sortOrder: videos.sortOrder });
  await audit(actor, "videos.create", "videos", created.id, input);
  return created;
}

export async function setPostStatus(actor: SessionUser, postId: string, status: string) {
  const [updated] = await db
    .update(communityPosts)
    .set({ status, reviewedAt: new Date() })
    .where(eq(communityPosts.id, postId))
    .returning({ id: communityPosts.id, userId: communityPosts.userId });
  if (!updated) throw new ServiceError(404, "POST_NOT_FOUND", "المنشور غير موجود");
  await audit(actor, `community.${status}`, "community_posts", postId);
  return updated;
}

export async function listPostRepliesAdmin(postId: string) {
  return db
    .select({
      id: communityReplies.id,
      body: communityReplies.body,
      mediaKind: communityReplies.mediaKind,
      mediaKey: communityReplies.mediaKey,
      createdAt: communityReplies.createdAt,
      authorName: users.name,
      authorRole: users.role,
    })
    .from(communityReplies)
    .innerJoin(users, eq(communityReplies.userId, users.id))
    .where(eq(communityReplies.postId, postId))
    .orderBy(communityReplies.createdAt)
    .limit(50);
}

export async function createPostReplyAdmin(
  actor: SessionUser,
  postId: string,
  input: { body: string; mediaKind: string; mediaKey?: string | null },
) {
  const postRows = await db
    .select({ id: communityPosts.id })
    .from(communityPosts)
    .where(eq(communityPosts.id, postId))
    .limit(1);
  if (!postRows[0]) throw new ServiceError(404, "POST_NOT_FOUND", "المنشور غير موجود");
  const [created] = await db
    .insert(communityReplies)
    .values({
      postId,
      userId: actor.id,
      body: input.body,
      mediaKind: input.mediaKind,
      mediaKey: input.mediaKey ?? null,
    })
    .returning({ id: communityReplies.id });
  await audit(actor, "community.reply", "community_replies", created.id, { postId, mediaKind: input.mediaKind });
  return created;
}

export async function listExamAttemptsAdmin() {
  return db
    .select({
      id: examAttempts.id,
      examTitle: exams.title,
      studentName: users.name,
      studentEmail: users.email,
      score: examAttempts.score,
      totalMarks: examAttempts.totalMarks,
      // An open attempt has no submission time yet; the admin table lists
      // submitted papers only, so the column stays a Date for the UI.
      submittedAt: sql<Date>`COALESCE(${examAttempts.submittedAt}, ${examAttempts.startedAt})::timestamptz`,
    })
    .from(examAttempts)
    .innerJoin(exams, eq(examAttempts.examId, exams.id))
    .innerJoin(users, eq(examAttempts.userId, users.id))
    .where(isNotNull(examAttempts.submittedAt))
    .orderBy(desc(examAttempts.submittedAt))
    .limit(100);
}

export async function listVideosAdmin() {
  return db
    .select({
      id: videos.id,
      title: videos.title,
      youtubeVideoId: videos.youtubeVideoId,
      durationSec: videos.durationSec,
      maxViews: videos.maxViews,
      lessonId: videos.lessonId,
      lessonTitle: lessons.title,
      courseTitle: courses.title,
      sortOrder: videos.sortOrder,
    })
    .from(videos)
    .innerJoin(lessons, eq(videos.lessonId, lessons.id))
    .innerJoin(courses, eq(lessons.courseId, courses.id))
    .orderBy(courses.title, lessons.sortOrder, videos.sortOrder)
    .limit(300);
}

export async function listLessonsAdmin() {
  return db
    .select({
      id: lessons.id,
      title: lessons.title,
      sortOrder: lessons.sortOrder,
      isFreePreview: lessons.isFreePreview,
      isPrepaid: lessons.isPrepaid,
      prepaidPriceCents: lessons.prepaidPriceCents,
      courseId: courses.id,
      courseTitle: courses.title,
      videosCount: sql<number>`(SELECT count(*)::int FROM ${videos} WHERE ${videos.lessonId} = ${lessons.id})`,
    })
    .from(lessons)
    .innerJoin(courses, eq(lessons.courseId, courses.id))
    .orderBy(courses.title, lessons.sortOrder)
    .limit(300);
}

export async function listCourseFilesAdmin() {
  return db
    .select({
      id: courseFiles.id,
      title: courseFiles.title,
      kind: courseFiles.kind,
      sizeBytes: courseFiles.sizeBytes,
      storageKey: courseFiles.storageKey,
      courseId: courseFiles.courseId,
      isFreePreview: courseFiles.isFreePreview,
      courseTitle: courses.title,
      createdAt: courseFiles.createdAt,
    })
    .from(courseFiles)
    .innerJoin(courses, eq(courseFiles.courseId, courses.id))
    .orderBy(desc(courseFiles.createdAt))
    .limit(100);
}

export async function listQuestionBankAdmin() {
  return db
    .select({
      id: questionBank.id,
      topic: questionBank.topic,
      kind: questionBank.kind,
      prompt: questionBank.prompt,
      options: questionBank.options,
      correctIndex: questionBank.correctIndex,
      explanation: questionBank.explanation,
      difficulty: questionBank.difficulty,
      marks: questionBank.marks,
      subjectName: subjects.name,
    })
    .from(questionBank)
    .innerJoin(subjects, eq(questionBank.subjectId, subjects.id))
    .orderBy(subjects.name, questionBank.difficulty)
    .limit(150);
}

export async function listSubscriptionsAdmin() {
  return db
    .select({
      id: subscriptions.id,
      status: subscriptions.status,
      startsAt: subscriptions.startsAt,
      endsAt: subscriptions.endsAt,
      studentName: users.name,
      studentEmail: users.email,
      courseTitle: courses.title,
      priceCents: courses.priceCents,
    })
    .from(subscriptions)
    .innerJoin(users, eq(subscriptions.userId, users.id))
    .innerJoin(courses, eq(subscriptions.courseId, courses.id))
    .orderBy(desc(subscriptions.startsAt))
    .limit(100);
}

export async function listInvoicesAdmin() {
  return db
    .select({
      id: invoices.id,
      number: invoices.number,
      totalCents: invoices.totalCents,
      issuedAt: invoices.issuedAt,
      orderId: invoices.orderId,
      studentName: users.name,
      studentEmail: users.email,
    })
    .from(invoices)
    .leftJoin(orders, eq(invoices.orderId, orders.id))
    .leftJoin(users, eq(orders.userId, users.id))
    /* Invoices raised for QA accounts are deliberately kept out of this table:
       it is the owner's money view, and a test invoice must never be read as
       revenue. The rows still exist in `invoices` and the student still sees
       their own copy — only this admin table filters them, through the single
       TEST_ACCOUNT_IDS list every money figure uses. An invoice that looks
       "missing" here is almost always a test account, not a query bug. */
    .where(sql`(${orders.userId} IS NULL OR ${orders.userId} NOT IN ${TEST_ACCOUNT_IDS})`)
    .orderBy(desc(invoices.issuedAt))
    .limit(100);
}

export async function listCommunityGroupsAdmin() {
  return db
    .select({
      id: communityGroups.id,
      name: communityGroups.name,
      description: communityGroups.description,
      scope: communityGroups.scope,
      courseId: communityGroups.courseId,
      courseTitle: courses.title,
      stageId: communityGroups.stageId,
      stageName: academicStages.name,
      coverImageUrl: communityGroups.coverImageUrl,
      iconKey: communityGroups.iconKey,
      isActive: communityGroups.isActive,
      moderationRequired: communityGroups.moderationRequired,
      sortOrder: communityGroups.sortOrder,
      membersCount: sql<number>`(SELECT count(*)::int FROM ${communityGroupMembers} WHERE ${communityGroupMembers.groupId} = ${communityGroups.id})`,
      postsCount: sql<number>`(SELECT count(*)::int FROM ${communityPosts} WHERE ${communityPosts.groupId} = ${communityGroups.id})`,
      createdAt: communityGroups.createdAt,
    })
    .from(communityGroups)
    .leftJoin(courses, eq(communityGroups.courseId, courses.id))
    .leftJoin(academicStages, eq(communityGroups.stageId, academicStages.id))
    .orderBy(communityGroups.sortOrder, desc(communityGroups.createdAt))
    .limit(100);
}

export async function createCommunityGroup(
  actor: SessionUser,
  input: {
    name: string;
    description?: string;
    scope: "public" | "course" | "stage" | "custom";
    courseId?: string | null;
    stageId?: string | null;
    coverImageUrl?: string | null;
    iconKey?: string | null;
    moderationRequired?: boolean;
    sortOrder?: number;
    memberUserIds?: string[];
  }
) {
  const [created] = await db
    .insert(communityGroups)
    .values({
      name: input.name,
      description: input.description ?? "",
      scope: input.scope,
      courseId: input.courseId ?? null,
      stageId: input.stageId ?? null,
      coverImageUrl: input.coverImageUrl ?? null,
      iconKey: input.iconKey ?? null,
      moderationRequired: input.moderationRequired ?? true,
      sortOrder: input.sortOrder ?? 0,
      isActive: true,
    })
    .returning({ id: communityGroups.id, name: communityGroups.name });
  if (input.scope === "custom" && Array.isArray(input.memberUserIds) && input.memberUserIds.length > 0) {
    await db
      .insert(communityGroupMembers)
      .values(input.memberUserIds.map((userId) => ({ groupId: created.id, userId })))
      .onConflictDoNothing();
  }
  await audit(actor, "community_groups.create", "community_groups", created.id, input);
  return created;
}

export async function updateCommunityGroup(
  actor: SessionUser,
  id: string,
  input: Partial<{
    name: string;
    description: string;
    scope: "public" | "course" | "stage" | "custom";
    courseId: string | null;
    stageId: string | null;
    coverImageUrl: string | null;
    iconKey: string | null;
    isActive: boolean;
    moderationRequired: boolean;
    sortOrder: number;
  }>
) {
  const set: Record<string, unknown> = { updatedAt: new Date() };
  if (input.name !== undefined) set.name = input.name;
  if (input.description !== undefined) set.description = input.description;
  if (input.scope !== undefined) set.scope = input.scope;
  if (input.courseId !== undefined) set.courseId = input.courseId;
  if (input.stageId !== undefined) set.stageId = input.stageId;
  if (input.coverImageUrl !== undefined) set.coverImageUrl = input.coverImageUrl;
  if (input.iconKey !== undefined) set.iconKey = input.iconKey;
  if (input.isActive !== undefined) set.isActive = input.isActive;
  if (input.moderationRequired !== undefined) set.moderationRequired = input.moderationRequired;
  if (input.sortOrder !== undefined) set.sortOrder = input.sortOrder;
  await db.update(communityGroups).set(set).where(eq(communityGroups.id, id));
  await audit(actor, "community_groups.update", "community_groups", id, input);
  return { id };
}

export async function deleteCommunityGroup(actor: SessionUser, id: string) {
  await db.delete(communityGroups).where(eq(communityGroups.id, id));
  await audit(actor, "community_groups.delete", "community_groups", id);
  return { id };
}

export async function listCommunityGroupMembersAdmin(groupId: string) {
  return db
    .select({ id: communityGroupMembers.id, userId: communityGroupMembers.userId, name: users.name, email: users.email, role: users.role, createdAt: communityGroupMembers.createdAt })
    .from(communityGroupMembers)
    .innerJoin(users, eq(communityGroupMembers.userId, users.id))
    .where(eq(communityGroupMembers.groupId, groupId))
    .orderBy(users.name);
}

export async function addCommunityGroupMember(actor: SessionUser, groupId: string, userId: string) {
  await db.insert(communityGroupMembers).values({ groupId, userId }).onConflictDoNothing();
  await audit(actor, "community_groups.add_member", "community_groups", groupId, { userId });
  return { groupId, userId };
}

export async function removeCommunityGroupMember(actor: SessionUser, groupId: string, userId: string) {
  await db.delete(communityGroupMembers).where(and(eq(communityGroupMembers.groupId, groupId), eq(communityGroupMembers.userId, userId)));
  await audit(actor, "community_groups.remove_member", "community_groups", groupId, { userId });
  return { groupId, userId };
}

export async function listCommunityPostsAdmin() {
  return db
    .select({
      id: communityPosts.id,
      body: communityPosts.body,
      status: communityPosts.status,
      likesCount: communityPosts.likesCount,
      createdAt: communityPosts.createdAt,
      authorName: users.name,
      authorRole: users.role,
      courseTitle: courses.title,
      groupId: communityPosts.groupId,
      groupName: communityGroups.name,
      repliesCount: sql<number>`(SELECT count(*)::int FROM ${communityReplies} WHERE ${communityReplies.postId} = ${communityPosts.id})`,
    })
    .from(communityPosts)
    .innerJoin(users, eq(communityPosts.userId, users.id))
    .leftJoin(courses, eq(communityPosts.courseId, courses.id))
    .leftJoin(communityGroups, eq(communityPosts.groupId, communityGroups.id))
    .orderBy(desc(communityPosts.createdAt))
    .limit(100);
}

/* ── session & login audit ── */

export async function listActiveSessionsAdmin(limit = 100) {
  /* "Active" has to mean active. The list used to return every session row,
     revoked and expired included, so a revoked session still looked live and
     the count never went down after a revoke. */
  return db
    .select({
      id: sessions.id,
      userId: sessions.userId,
      userName: users.name,
      userEmail: users.email,
      userRole: users.role,
      expiresAt: sessions.expiresAt,
      createdAt: sessions.createdAt,
      /* The raw string the browser sent: the console reads the device from it
         instead of showing a row with no idea what signed in. */
      userAgent: sessions.userAgent,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(isNull(sessions.revokedAt), gt(sessions.expiresAt, new Date())))
    .orderBy(desc(sessions.createdAt))
    .limit(limit);
}

export async function revokeSessionAdmin(actor: SessionUser, sessionId: string) {
  await db.delete(sessions).where(eq(sessions.id, sessionId));
  await audit(actor, "auth.session.revoke", "sessions", sessionId);
  return { id: sessionId };
}

export async function cancelSubscriptionAdmin(actor: SessionUser, subscriptionId: string, reason?: string) {
  const [updated] = await db
    .update(subscriptions)
    .set({ status: "cancelled", endsAt: new Date() })
    .where(eq(subscriptions.id, subscriptionId))
    .returning({ id: subscriptions.id, userId: subscriptions.userId, courseId: subscriptions.courseId });
  if (!updated) throw new ServiceError(404, "SUB_NOT_FOUND", "الاشتراك غير موجود");
  await audit(actor, "subscriptions.cancel", "subscriptions", subscriptionId, { reason });
  return updated;
}

/** Community moderator stats: top moderators + activity counts. */
export async function getCommunityModeratorStats() {
  const [repliesCount] = await db
    .select({ value: sql<number>`count(*)::int` })
    .from(communityReplies);
  const [approvedCount] = await db
    .select({ value: sql<number>`count(*)::int` })
    .from(communityPosts)
    .where(eq(communityPosts.status, "approved"));
  const [pendingCount] = await db
    .select({ value: sql<number>`count(*)::int` })
    .from(communityPosts)
    .where(eq(communityPosts.status, "pending"));
  const [rejectedCount] = await db
    .select({ value: sql<number>`count(*)::int` })
    .from(communityPosts)
    .where(eq(communityPosts.status, "rejected"));
  const top = await db
    .select({
      userId: communityReplies.userId,
      userName: users.name,
      repliesCount: sql<number>`count(*)::int`,
      lastReplyAt: sql<string>`max(${communityReplies.createdAt})::text`,
    })
    .from(communityReplies)
    .innerJoin(users, eq(communityReplies.userId, users.id))
    .groupBy(communityReplies.userId, users.name)
    .orderBy(sql`count(*) DESC`)
    .limit(10);
  const num = (r: { value: number } | { value: number }[] | undefined) => {
    if (Array.isArray(r)) return r[0]?.value ?? 0;
    return r?.value ?? 0;
  };
  return {
    totals: {
      replies: num(repliesCount),
      approvedPosts: num(approvedCount),
      pendingPosts: num(pendingCount),
      rejectedPosts: num(rejectedCount),
    },
    top,
  };
}

export async function listStagesAdmin() {
  return db
    .select({
      id: academicStages.id,
      name: academicStages.name,
      slug: academicStages.slug,
      sortOrder: academicStages.sortOrder,
    })
    .from(academicStages)
    .orderBy(academicStages.sortOrder);
}

/* ── payment channels ── */

export async function listPaymentChannels() {
  return db
    .select({
      id: paymentChannels.id,
      type: paymentChannels.type,
      label: paymentChannels.label,
      account: paymentChannels.account,
      owner: paymentChannels.owner,
      hint: paymentChannels.hint,
      isActive: paymentChannels.isActive,
      sortOrder: paymentChannels.sortOrder,
      createdAt: paymentChannels.createdAt,
      updatedAt: paymentChannels.updatedAt,
    })
    .from(paymentChannels)
    .orderBy(paymentChannels.sortOrder);
}

export async function upsertPaymentChannel(
  actor: SessionUser,
  input: {
    id: string;
    type?: "instapay" | "vodafone_cash" | "etisalat_cash" | "orange_cash" | "bank_transfer" | "other";
    label?: string;
    account?: string;
    owner?: string;
    hint?: string | null;
    isActive?: boolean;
    sortOrder?: number;
  }
) {
  const existing = await db
    .select()
    .from(paymentChannels)
    .where(eq(paymentChannels.id, input.id))
    .limit(1);
  
  const current = existing[0];
  const set: Record<string, unknown> = {
    updatedAt: new Date(),
  };
  if (input.type !== undefined) set.type = input.type;
  if (input.label !== undefined) set.label = input.label;
  if (input.account !== undefined) set.account = input.account;
  if (input.owner !== undefined) set.owner = input.owner;
  if (input.hint !== undefined) set.hint = input.hint;
  if (input.isActive !== undefined) set.isActive = input.isActive;
  if (input.sortOrder !== undefined) set.sortOrder = input.sortOrder;

  if (current) {
    // Update existing
    await db
      .update(paymentChannels)
      .set(set)
      .where(eq(paymentChannels.id, input.id));
  } else {
    // Insert new - need required fields
    if (!input.type || !input.label || !input.account || !input.owner) {
      throw new ServiceError(422, "MISSING_FIELDS", "جميع الحقول مطلوبة عند إنشاء قناة جديدة");
    }
    await db.insert(paymentChannels).values({
      id: input.id,
      type: input.type,
      label: input.label,
      account: input.account,
      owner: input.owner,
      hint: input.hint ?? null,
      isActive: input.isActive ?? true,
      sortOrder: input.sortOrder ?? 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }
  await audit(actor, "payment_channels.upsert", "payment_channels", input.id, input);
  return { id: input.id };
}

export async function deletePaymentChannel(actor: SessionUser, id: string) {
  await db.delete(paymentChannels).where(eq(paymentChannels.id, id));
  await audit(actor, "payment_channels.delete", "payment_channels", id);
  return { id };
}

export async function reorderPaymentChannels(actor: SessionUser, ids: string[]) {
  for (let i = 0; i < ids.length; i++) {
    await db
      .update(paymentChannels)
      .set({ sortOrder: i + 1, updatedAt: new Date() })
      .where(eq(paymentChannels.id, ids[i]));
  }
  await audit(actor, "payment_channels.reorder", "payment_channels", null, { count: ids.length });
  return { count: ids.length };
}

