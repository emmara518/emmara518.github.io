import { and, asc, desc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  exams,
  examQuestions,
  questionBank,
  examAttempts,
  examOpens,
  courses,
  notifications,
} from "@/db/schema";
import { ServiceError } from "../errors";
import { isUuid } from "../http";
import { hasActiveSubscription } from "./billing.service";

/**
 * Exams — questions NEVER include correct answers before submission.
 * Grading is 100% server-side; attempts persist an immutable graded snapshot.
 */

export async function getExamRoom(examId: string, userId: string) {
  /* A URL that is not an exam id (a stale link, a typed path like
     /dashboard/exams/results) must answer "not found", not crash: the id went
     straight into a uuid comparison and Postgres raised 22P02, which surfaced
     as a 500 and took the page down. */
  if (!isUuid(examId)) throw new ServiceError(404, "EXAM_NOT_FOUND", "الامتحان غير موجود");
  const examRows = await db
    .select({
      id: exams.id,
      title: exams.title,
      type: exams.type,
      durationMin: exams.durationMin,
      perQuestionSec: exams.perQuestionSec,
      maxAttempts: exams.maxAttempts,
      passingScore: exams.passingScore,
      shuffleQuestions: exams.shuffleQuestions,
      showResultsImmediately: exams.showResultsImmediately,
      availableFrom: exams.availableFrom,
      availableUntil: exams.availableUntil,
      prerequisiteExamId: exams.prerequisiteExamId,
      isActive: exams.isActive,
      courseId: exams.courseId,
      courseTitle: courses.title,
      courseSlug: courses.slug,
    })
    .from(exams)
    .innerJoin(courses, eq(exams.courseId, courses.id))
    .where(and(eq(exams.id, examId), eq(exams.isPublished, true)))
    .limit(1);
  const exam = examRows[0];
  if (!exam) throw new ServiceError(404, "EXAM_NOT_FOUND", "الامتحان غير موجود");
  if (!exam.isActive) throw new ServiceError(403, "EXAM_INACTIVE", "هذا الامتحان معطل حالياً");

  // Four independent reads, one round trip: enrolment, this student's attempts,
  // the questions, and the prerequisite attempts. The room used to run them one
  // after another (six serial round trips before the first question rendered).
  const now = new Date();
  const [enrolled, attempts, links, prerequisiteRows] = await Promise.all([
    hasActiveSubscription(userId, exam.courseId),
    db
      .select({ id: examAttempts.id, score: examAttempts.score, totalMarks: examAttempts.totalMarks })
      .from(examAttempts)
      // Only SUBMITTED attempts count against maxAttempts: an attempt the
      // student started and walked away from must not burn one of their tries.
      .where(
        and(
          eq(examAttempts.examId, examId),
          eq(examAttempts.userId, userId),
          isNotNull(examAttempts.submittedAt),
        ),
      ),
    db
      .select({
        questionId: examQuestions.questionId,
        prompt: questionBank.prompt,
        options: questionBank.options,
        /* The exam's own marks when it sets them, the bank's otherwise: the
           paper the student reads has to agree with the total the admin sees. */
        marks: sql<number>`COALESCE(${examQuestions.marks}, ${questionBank.marks})`,
        kind: questionBank.kind,
        topic: questionBank.topic,
      })
      .from(examQuestions)
      .innerJoin(questionBank, eq(examQuestions.questionId, questionBank.id))
      .where(eq(examQuestions.examId, examId))
      .orderBy(asc(examQuestions.sortOrder)),
    exam.prerequisiteExamId
      ? db
          .select({ id: examAttempts.id, score: examAttempts.score, totalMarks: examAttempts.totalMarks })
          .from(examAttempts)
          .where(and(
            eq(examAttempts.examId, exam.prerequisiteExamId),
            eq(examAttempts.userId, userId),
          ))
      : Promise.resolve([] as { id: string; score: number; totalMarks: number }[]),
  ]);

  if (!enrolled) throw new ServiceError(403, "NOT_ENROLLED", "يجب الاشتراك في الكورس لدخول الامتحان");

  if (exam.availableFrom && exam.availableFrom > now) {
    throw new ServiceError(403, "EXAM_NOT_OPEN", `الامتحان سيفتح في ${exam.availableFrom.toLocaleString("ar-EG")}`);
  }
  if (exam.availableUntil && exam.availableUntil < now) {
    throw new ServiceError(403, "EXAM_CLOSED", "انتهت نافذة هذا الامتحان");
  }

  if (exam.prerequisiteExamId) {
    const passingPercent = exam.passingScore;
    const passed = prerequisiteRows.find((r) => r.totalMarks > 0 && (r.score / r.totalMarks) * 100 >= passingPercent);
    if (!passed) {
      throw new ServiceError(403, "PREREQ_NOT_MET", "يجب اجتياز الامتحان المسبق أولاً");
    }
  }

  /* Defence in depth: even if a published exam has no questions (older rows),
     the student gets a clear message instead of a blank paper with a clock. */
  if (links.length === 0) {
    throw new ServiceError(403, "EXAM_HAS_NO_QUESTIONS", "الامتحان لسه من غير أسئلة — كلّم المستر");
  }

  if (exam.maxAttempts != null && attempts.length >= exam.maxAttempts) {
    throw new ServiceError(403, "ATTEMPTS_EXHAUSTED", `لقد استنفذت الحد الأقصى من المحاولات (${exam.maxAttempts})`);
  }

  let questions = links.map((q) => ({
    id: q.questionId,
    prompt: q.prompt,
    options: q.options,
    marks: q.marks,
    kind: q.kind,
    topic: q.topic,
  }));

  if (exam.shuffleQuestions) {
    for (let i = questions.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [questions[i], questions[j]] = [questions[j], questions[i]];
    }
  }

  return {
    exam: {
      id: exam.id,
      title: exam.title,
      type: exam.type,
      durationMin: exam.durationMin,
      perQuestionSec: exam.perQuestionSec,
      passingScore: exam.passingScore,
      showResultsImmediately: exam.showResultsImmediately,
      maxAttempts: exam.maxAttempts,
      courseTitle: exam.courseTitle,
      courseSlug: exam.courseSlug,
      totalMarks: questions.reduce((s, q) => s + q.marks, 0),
    },
    questions,
    attemptsCount: attempts.length,
    bestScore: attempts.length ? Math.max(...attempts.map((a) => a.score)) : null,
    /** The attempt in progress, if any: the client resumes this deadline. */
    openAttempt: await openAttemptFor(examId, userId, exam.durationMin),
  };
}

const ATTEMPT_GRACE_SECONDS = 60;

export type OpenAttempt = { id: string; startedAt: string; deadline: string };

/** The student's unsubmitted attempt, with the deadline the SERVER enforces. */
export async function openAttemptFor(
  examId: string,
  userId: string,
  durationMin: number,
): Promise<OpenAttempt | null> {
  const rows = await db
    .select({ id: examAttempts.id, startedAt: examAttempts.startedAt })
    .from(examAttempts)
    .where(
      and(
        eq(examAttempts.examId, examId),
        eq(examAttempts.userId, userId),
        isNull(examAttempts.submittedAt),
      ),
    )
    .orderBy(asc(examAttempts.startedAt))
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  const deadline = row.startedAt.getTime() + durationMin * 60_000;
  /* Past the deadline and the grace window the attempt is dead, not open: the
     room must not show a frozen timer and the student must not be stuck on it.
     startAttempt closes the row on the server the next time they press ابدأ. */
  if (Date.now() > deadline + ATTEMPT_GRACE_SECONDS * 1000) return null;
  return {
    id: row.id,
    startedAt: row.startedAt.toISOString(),
    deadline: new Date(deadline).toISOString(),
  };
}

/**
 * Closes attempts whose clock ran out while the student was away.
 *
 * A student who closed the tab mid-exam left `submitted_at = null` forever:
 * startAttempt kept handing back the dead attempt, submit and draft-save
 * refused it as late, and there was no way to sit the exam again. The row is
 * closed as auto-submitted at the moment the time actually ran out.
 */
export async function closeExpiredAttempts(
  examId: string,
  userId: string,
  durationMin: number,
): Promise<number> {
  const rows = await db
    .select({ id: examAttempts.id, startedAt: examAttempts.startedAt })
    .from(examAttempts)
    .where(
      and(eq(examAttempts.examId, examId), eq(examAttempts.userId, userId), isNull(examAttempts.submittedAt)),
    );
  const cutoff = ATTEMPT_GRACE_SECONDS * 1000;
  let closed = 0;
  for (const row of rows) {
    const endedAt = row.startedAt.getTime() + durationMin * 60_000;
    if (Date.now() <= endedAt + cutoff) continue;
    await db
      .update(examAttempts)
      .set({ submittedAt: new Date(endedAt), autoSubmitted: true })
      .where(eq(examAttempts.id, row.id));
    closed++;
  }
  return closed;
}

/**
 * Starts (or resumes) an attempt and writes startedAt on the server.
 *
 * The clock used to live only in the browser, so a reload reset it and the
 * student had unlimited time. The row is the clock now: reloading returns the
 * same deadline, and submitting past it is refused.
 */
export async function startAttempt(examId: string, userId: string) {
  const room = await getExamRoom(examId, userId); // enrolment, window, attempts, prerequisite
  // Every open is recorded — a resume counts, because the student opened it.
  await db.insert(examOpens).values({ userId, examId });
  if (room.openAttempt) {
    return { attempt: room.openAttempt, resumed: true, durationMin: room.exam.durationMin };
  }

  /* No open attempt, but the student may be carrying one whose time ran out
     while they were away. Close it first so the attempt count is honest. */
  const closed = await closeExpiredAttempts(examId, userId, room.exam.durationMin);
  if (closed > 0 && room.exam.maxAttempts != null) {
    const usedRow = await db
      .select({ value: sql<number>`count(*)::int` })
      .from(examAttempts)
      .where(
        and(
          eq(examAttempts.examId, examId),
          eq(examAttempts.userId, userId),
          isNotNull(examAttempts.submittedAt),
        ),
      );
    if (Number(usedRow[0]?.value ?? 0) >= room.exam.maxAttempts) {
      throw new ServiceError(
        403,
        "ATTEMPTS_EXHAUSTED",
        `لقد استنفذت الحد الأقصى من المحاولات (${room.exam.maxAttempts})`,
      );
    }
  }

  const [created] = await db
    .insert(examAttempts)
    .values({ examId, userId, answers: [], startedAt: new Date(), submittedAt: null })
    .returning({ id: examAttempts.id, startedAt: examAttempts.startedAt });
  return {
    attempt: {
      id: created.id,
      startedAt: created.startedAt.toISOString(),
      deadline: new Date(created.startedAt.getTime() + room.exam.durationMin * 60_000).toISOString(),
    },
    resumed: false,
    durationMin: room.exam.durationMin,
  };
}

/** Saves the answers typed so far on an open attempt (a draft, not a result). */
export async function saveAttemptAnswers(
  examId: string,
  userId: string,
  attemptId: string,
  answers: { questionId: string; choiceIndex: number | null }[],
) {
  const rows = await db
    .select({ id: examAttempts.id, startedAt: examAttempts.startedAt, submittedAt: examAttempts.submittedAt })
    .from(examAttempts)
    .where(
      and(eq(examAttempts.id, attemptId), eq(examAttempts.userId, userId), eq(examAttempts.examId, examId)),
    )
    .limit(1);
  const attempt = rows[0];
  if (!attempt) throw new ServiceError(404, "ATTEMPT_NOT_FOUND", "المحاولة غير موجودة");
  if (attempt.submittedAt) throw new ServiceError(409, "ATTEMPT_SUBMITTED", "المحاولة اتسلّمت بالفعل");

  const examRows = await db
    .select({ durationMin: exams.durationMin })
    .from(exams)
    .where(eq(exams.id, examId))
    .limit(1);
  const durationMin = examRows[0]?.durationMin ?? 0;
  const deadline = attempt.startedAt.getTime() + durationMin * 60_000 + ATTEMPT_GRACE_SECONDS * 1000;
  if (Date.now() > deadline) {
    throw new ServiceError(403, "EXAM_TIME_UP", "انتهى وقت الامتحان");
  }

  const draft = answers.map((a) => ({ questionId: a.questionId, choiceIndex: a.choiceIndex, correct: false }));
  await db.update(examAttempts).set({ answers: draft }).where(eq(examAttempts.id, attemptId));
  return { attemptId, saved: draft.length };
}

export type ExamSubmissionAnswer = { questionId: string; choiceIndex: number | null };

export async function submitAttempt(
  examId: string,
  userId: string,
  answers: ExamSubmissionAnswer[],
  attemptId?: string,
) {
  const room = await getExamRoom(examId, userId); // performs enrollment + existence checks

  /* The deadline lives on the server. A submission that arrives after
     startedAt + duration (+ a minute of grace for a slow connection) is refused:
     the client's clock is not evidence of anything. Inside the grace window the
     attempt is closed and flagged autoSubmitted so the result screen can say so. */
  const open = attemptId
    ? (
        await db
          .select({ id: examAttempts.id, startedAt: examAttempts.startedAt })
          .from(examAttempts)
          .where(
            and(
              eq(examAttempts.id, attemptId),
              eq(examAttempts.userId, userId),
              eq(examAttempts.examId, examId),
              isNull(examAttempts.submittedAt),
            ),
          )
          .limit(1)
      )[0]
    : (
        await db
          .select({ id: examAttempts.id, startedAt: examAttempts.startedAt })
          .from(examAttempts)
          .where(
            and(
              eq(examAttempts.examId, examId),
              eq(examAttempts.userId, userId),
              isNull(examAttempts.submittedAt),
            ),
          )
          .orderBy(asc(examAttempts.startedAt))
          .limit(1)
      )[0];

  let autoSubmitted = false;
  if (open) {
    const deadline = open.startedAt.getTime() + room.exam.durationMin * 60_000;
    const lateMs = Date.now() - deadline;
    if (lateMs > ATTEMPT_GRACE_SECONDS * 1000) {
      throw new ServiceError(403, "EXAM_TIME_UP", "انتهى وقت الامتحان — التسليم اتقفل");
    }
    autoSubmitted = lateMs > 0;
  }

  const questionIds = room.questions.map((q) => q.id);
  const full = questionIds.length
    ? await db
        .select({
          id: questionBank.id,
          correctIndex: questionBank.correctIndex,
          /* Same COALESCE as the paper: a question worth 3 inside this exam
             must score 3 here, not the bank's 1. */
          marks: sql<number>`COALESCE(${examQuestions.marks}, ${questionBank.marks})`,
          explanation: questionBank.explanation,
          prompt: questionBank.prompt,
          options: questionBank.options,
        })
        .from(questionBank)
        .innerJoin(
          examQuestions,
          and(eq(examQuestions.questionId, questionBank.id), eq(examQuestions.examId, examId))
        )
        .where(inArray(questionBank.id, questionIds))
    : [];

  const chosenMap = new Map(answers.map((a) => [a.questionId, a.choiceIndex]));
  let score = 0;
  const results = full.map((q) => {
    const chosen = chosenMap.get(q.id) ?? null;
    const correct = chosen !== null && chosen === q.correctIndex;
    if (correct) score += q.marks;
    return {
      questionId: q.id,
      prompt: q.prompt,
      options: q.options,
      chosen,
      correctIndex: q.correctIndex,
      correct,
      explanation: q.explanation,
      marks: q.marks,
    };
  });

  const totalMarks = full.reduce((s, q) => s + q.marks, 0);

  const graded = full.map((q) => ({
    questionId: q.id,
    choiceIndex: chosenMap.get(q.id) ?? null,
    correct: chosenMap.get(q.id) === q.correctIndex,
    marks: q.marks,
  }));

  const [attempt] = open
    ? await db
        .update(examAttempts)
        .set({ score, totalMarks, answers: graded, submittedAt: new Date(), autoSubmitted })
        .where(eq(examAttempts.id, open.id))
        .returning({ id: examAttempts.id })
    : await db
        .insert(examAttempts)
        .values({
          examId,
          userId,
          score,
          totalMarks,
          answers: graded,
          submittedAt: new Date(),
          autoSubmitted,
        })
        .returning({ id: examAttempts.id });

  await db.insert(notifications).values({
    userId,
    title: "نتيجة امتحان",
    body: `حصلت على ${score} من ${totalMarks} في «${room.exam.title}»`,
    kind: "exam",
  });

  /* Answers must not leak while the exam is still retakeable: with
     showResultsImmediately off, a student could submit empty, read every
     correctIndex from this response, and resubmit for full marks. */
  if (!room.exam.showResultsImmediately) {
    return {
      attemptId: attempt.id,
      score,
      totalMarks,
      examTitle: room.exam.title,
      results: results.map((r) => ({
        questionId: r.questionId,
        prompt: r.prompt,
        options: r.options,
        chosen: r.chosen,
        correct: null as unknown as boolean,
        marks: r.marks,
        correctIndex: null,
        explanation: null,
      })),
    };
  }

  return { attemptId: attempt.id, score, totalMarks, results, examTitle: room.exam.title };
}

/** Attempt history for dashboards. */
export async function listMyAttempts(userId: string) {
  return db
    .select({
      id: examAttempts.id,
      score: examAttempts.score,
      totalMarks: examAttempts.totalMarks,
      submittedAt: examAttempts.submittedAt,
      examTitle: exams.title,
      courseSlug: courses.slug,
    })
    .from(examAttempts)
    .innerJoin(exams, eq(examAttempts.examId, exams.id))
    .innerJoin(courses, eq(exams.courseId, courses.id))
    // An archived exam's attempts are history the student cannot open any more,
    // so they do not belong in "my activity": they showed up as dead rows with a
    // score and no way in.
    .where(and(eq(examAttempts.userId, userId), eq(exams.isPublished, true)))
    .orderBy(sql`${examAttempts.submittedAt} DESC`)
    .limit(8);
}

export type ExamResultForStudent = {
  examTitle: string;
  attemptsCount: number;
  bestScore: number;
  bestTotal: number;
  latest: {
    attemptId: string;
    score: number;
    totalMarks: number;
    submittedAt: Date;
    autoSubmitted: boolean;
    results: {
      questionId: string;
      prompt: string;
      options: string[];
      chosen: number | null;
      correctIndex: number;
      correct: boolean;
      explanation: string;
      marks: number;
    }[];
  } | null;
};

/**
 * The result screen for a student who has no attempts left.
 *
 * `getExamRoom` refuses an exhausted exam (the room is closed, correctly), which
 * left the student on a dead end with only "back to the exams". This returns the
 * graded snapshot they already earned so the page can show it instead.
 */
export async function getExamResultForStudent(
  examId: string,
  userId: string,
): Promise<ExamResultForStudent | null> {
  const examRows = await db
    .select({ id: exams.id, title: exams.title })
    .from(exams)
    .where(and(eq(exams.id, examId), eq(exams.isPublished, true)))
    .limit(1);
  const exam = examRows[0];
  if (!exam) return null;

  const attempts = await db
    .select({
      id: examAttempts.id,
      score: examAttempts.score,
      totalMarks: examAttempts.totalMarks,
      submittedAt: examAttempts.submittedAt,
      autoSubmitted: examAttempts.autoSubmitted,
      answers: examAttempts.answers,
    })
    .from(examAttempts)
    .where(
      and(eq(examAttempts.examId, examId), eq(examAttempts.userId, userId), isNotNull(examAttempts.submittedAt)),
    )
    .orderBy(desc(examAttempts.submittedAt));
  if (attempts.length === 0) return null;

  const latest = attempts[0];
  const links = await db
    .select({ questionId: examQuestions.questionId })
    .from(examQuestions)
    .where(eq(examQuestions.examId, examId))
    .orderBy(asc(examQuestions.sortOrder));
  const ids = links.map((l) => l.questionId);
  const bank = ids.length
    ? await db
        .select({
          id: questionBank.id,
          prompt: questionBank.prompt,
          options: questionBank.options,
          correctIndex: questionBank.correctIndex,
          explanation: questionBank.explanation,
          marks: sql<number>`COALESCE(${examQuestions.marks}, ${questionBank.marks})`,
        })
        .from(questionBank)
        .innerJoin(
          examQuestions,
          and(eq(examQuestions.questionId, questionBank.id), eq(examQuestions.examId, examId))
        )
        .where(inArray(questionBank.id, ids))
    : [];
  const byId = new Map(bank.map((q) => [q.id, q]));
  const chosenBy = new Map((latest.answers ?? []).map((a) => [a.questionId, a.choiceIndex]));
  /* The marks recorded with the attempt win over today's exam marks, so the
     chips add up to the total the student was actually given. */
  const recordedMarks = new Map(
    (latest.answers ?? []).flatMap((a) => (typeof a.marks === "number" ? [[a.questionId, a.marks] as const] : []))
  );

  const results = ids.flatMap((id) => {
    const q = byId.get(id);
    if (!q) return [];
    const chosen = chosenBy.get(id) ?? null;
    return [
      {
        questionId: q.id,
        prompt: q.prompt,
        options: q.options,
        chosen,
        correctIndex: q.correctIndex,
        correct: chosen !== null && chosen === q.correctIndex,
        explanation: q.explanation,
        marks: recordedMarks.get(q.id) ?? q.marks,
      },
    ];
  });

  return {
    examTitle: exam.title,
    attemptsCount: attempts.length,
    bestScore: Math.max(...attempts.map((a) => a.score)),
    bestTotal: Math.max(...attempts.map((a) => a.totalMarks)),
    latest: {
      attemptId: latest.id,
      score: latest.score,
      totalMarks: latest.totalMarks,
      submittedAt: latest.submittedAt as Date,
      autoSubmitted: latest.autoSubmitted,
      results,
    },
  };
}
