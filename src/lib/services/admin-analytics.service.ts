import { and, desc, eq, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  assignmentSubmissions,
  assignments,
  courses,
  examAttempts,
  exams,
  lessons,
  studentProgress,
  users,
  videos,
} from "@/db/schema";

/**
 * The three statistics screens the reference keeps: video statistics, exam
 * statistics and homework results. Every column here is computed from a column
 * that exists — no placeholder metrics.
 */


/**
 * Test accounts are not students. The QA and audit teams created accounts on
 * this database by the hundred (dros-test.com, example.com, test.com,
 * audit.com, ultra-*), and every one of them inflated the viewers, attempts
 * and completion the owner reads. A number the school cannot reproduce with
 * real students is worse than no number.
 */
export const TEST_ACCOUNT_IDS = sql`(SELECT id FROM users WHERE email ILIKE '%dros-test.com' OR email ILIKE '%example.com' OR email ILIKE '%test.com' OR email ILIKE '%audit.com' OR email ILIKE 'ultra-%')`;

export interface VideoStatRow {
  id: string;
  title: string;
  courseTitle: string;
  lessonTitle: string;
  durationSec: number;
  viewers: number;
  views: number;
  completed: number;
  avgWatchedSec: number;
  completionRate: number | null;
  lastViewedAt: string | null;
}

export async function listVideoStatsAdmin(): Promise<VideoStatRow[]> {
  const rows = await db
    .select({
      id: videos.id,
      title: videos.title,
      courseTitle: courses.title,
      lessonTitle: lessons.title,
      durationSec: videos.durationSec,
      viewers: sql<number>`(SELECT count(DISTINCT p.user_id)::int FROM ${studentProgress} p WHERE p.video_id = ${videos.id} AND p.user_id NOT IN ${TEST_ACCOUNT_IDS})`,
      views: sql<number>`(SELECT COALESCE(sum(p.view_count), 0)::int FROM ${studentProgress} p WHERE p.video_id = ${videos.id} AND p.user_id NOT IN ${TEST_ACCOUNT_IDS})`,
      completed: sql<number>`(SELECT count(*)::int FROM ${studentProgress} p WHERE p.video_id = ${videos.id} AND p.completed_at IS NOT NULL AND p.user_id NOT IN ${TEST_ACCOUNT_IDS})`,
      avgWatched: sql<number>`(SELECT COALESCE(round(avg(p.watched_seconds)), 0)::int FROM ${studentProgress} p WHERE p.video_id = ${videos.id} AND p.user_id NOT IN ${TEST_ACCOUNT_IDS})`,
      lastViewedAt: sql<string | null>`(SELECT max(p.last_viewed_at)::text FROM ${studentProgress} p WHERE p.video_id = ${videos.id} AND p.user_id NOT IN ${TEST_ACCOUNT_IDS})`,
    })
    .from(videos)
    .innerJoin(lessons, eq(videos.lessonId, lessons.id))
    .innerJoin(courses, eq(lessons.courseId, courses.id))
    /* An archived course is out of the catalogue, so its videos are not part
       of the numbers either: a test course left the statistics showing two
       videos and 16 views that no student could ever open. */
    .where(ne(courses.status, "archived"))
    .orderBy(videos.title)
    .limit(300);

  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    courseTitle: r.courseTitle,
    lessonTitle: r.lessonTitle,
    durationSec: r.durationSec,
    viewers: r.viewers,
    views: r.views,
    completed: r.completed,
    avgWatchedSec: r.avgWatched,
    completionRate: r.viewers > 0 ? Math.round((r.completed / r.viewers) * 100) : null,
    lastViewedAt: r.lastViewedAt,
  }));
}

export interface ExamStatRow {
  id: string;
  title: string;
  courseTitle: string;
  attemptsCount: number;
  studentsCount: number;
  passedCount: number;
  passRate: number | null;
  avgPercent: number | null;
}

export async function listExamStatsAdmin(): Promise<ExamStatRow[]> {
  const rows = await db
    .select({
      id: exams.id,
      title: exams.title,
      courseTitle: courses.title,
      attemptsCount: sql<number>`(SELECT count(*)::int FROM ${examAttempts} a WHERE a.exam_id = ${exams.id} AND a.user_id NOT IN ${TEST_ACCOUNT_IDS})`,
      studentsCount: sql<number>`(SELECT count(DISTINCT a.user_id)::int FROM ${examAttempts} a WHERE a.exam_id = ${exams.id} AND a.user_id NOT IN ${TEST_ACCOUNT_IDS})`,
      passedCount: sql<number>`(SELECT count(*)::int FROM ${examAttempts} a WHERE a.exam_id = ${exams.id} AND a.user_id NOT IN ${TEST_ACCOUNT_IDS} AND a.total_marks > 0 AND (a.score::numeric / a.total_marks) >= 0.6)`,
      avgPercent: sql<number | null>`(SELECT round(avg(a.score::numeric / NULLIF(a.total_marks,0) * 100))::int FROM ${examAttempts} a WHERE a.exam_id = ${exams.id} AND a.user_id NOT IN ${TEST_ACCOUNT_IDS})`,
    })
    .from(exams)
    .innerJoin(courses, eq(exams.courseId, courses.id))
    /* Archived exams keep their attempts but leave the statistics: a column of
       rows nobody can sit distorts the pass rate the admin reads. */
    .where(and(eq(exams.isActive, true), ne(courses.status, "archived")))
    .orderBy(desc(exams.createdAt))
    .limit(200);

  return rows.map((r) => ({
    ...r,
    passRate: r.attemptsCount > 0 ? Math.round((r.passedCount / r.attemptsCount) * 100) : null,
  }));
}

export interface AssignmentResultRow {
  id: string;
  assignmentTitle: string;
  courseTitle: string;
  studentName: string;
  studentEmail: string;
  score: number | null;
  maxScore: number;
  graded: boolean;
  submittedAt: string;
}

export async function listAssignmentResultsAdmin(): Promise<AssignmentResultRow[]> {
  const rows = await db
    .select({
      id: assignmentSubmissions.id,
      assignmentTitle: assignments.title,
      courseTitle: courses.title,
      studentName: users.name,
      studentEmail: users.email,
      score: assignmentSubmissions.score,
      maxScore: assignments.maxScore,
      submittedAt: assignmentSubmissions.submittedAt,
    })
    .from(assignmentSubmissions)
    .innerJoin(assignments, eq(assignmentSubmissions.assignmentId, assignments.id))
    .innerJoin(courses, eq(assignments.courseId, courses.id))
    .innerJoin(users, eq(assignmentSubmissions.userId, users.id))
    .orderBy(desc(assignmentSubmissions.submittedAt))
    .limit(300);

  return rows.map((r) => ({
    ...r,
    graded: r.score !== null,
    submittedAt: r.submittedAt.toISOString(),
  }));
}
