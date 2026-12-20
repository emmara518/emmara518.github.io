import Link from "next/link";
import { courseName } from "@/lib/format";
import { ArrowLeft, BookOpen, Clock, Play, Sparkles } from "lucide-react";
import type { NextAction } from "@/lib/services/dashboard.service";
import { Badge, Card, EmptyState, buttonStyles } from "@/components/ui";
import { LearningCard, type LearningCardEnrollment } from "@/components/learning-card";

/** Student workspace widgets — real data only, quiet visual language. */

type ExamItem = {
  id: string;
  title: string;
  durationMin: number;
  courseTitle: string;
  status: { attemptsCount: number; bestScore: number; bestTotal: number } | null;
};

type Stats = {
  coursesCount: number;
  videosCompleted: number;
  avgProgress: number;
  examsCount: number;
};

export type { LearningCardEnrollment, ExamItem as DashboardExam, Stats as DashboardStats };

/* ── 0. NEXT BEST ACTION CHIP (header) ──────────────────────────────────── */

/** Compact "what to do next" pill for the greeting row. Hidden when there's
 *  no actionable next step. */
export function NextBestActionChip({ action }: { action: NextAction | null }) {
  // No real next step: the "what to do now" card below already carries the
  // primary call to action, so a second identical pill here was just noise.
  if (!action) return null;
  const label =
    action.kind === "lesson"
      ? `الدرس التالي: ${action.lessonTitle}`
      : `اختبار متاح: ${action.examTitle}`;
  return (
    <Link
      href={action.href}
      className="inline-flex min-h-11 max-w-full min-w-0 items-center gap-2 truncate rounded-full border border-line bg-surface px-4 py-2 text-xs font-bold text-ink hover:border-brand hover:text-brand"
    >
      {action.kind === "lesson" ? (
        <Play size={12} fill="currentColor" className="shrink-0" />
      ) : (
        <Sparkles size={12} className="shrink-0" />
      )}
      <span className="truncate">{label}</span>
    </Link>
  );
}

/** Backwards-compat alias for the original MentorChip import. */
export const MentorChip = NextBestActionChip;

/* ── 1. NEXT ACTION ─────────────────────────────────────────────────────── */

export function NextActionCard({
  action,
  progressPct,
}: {
  action: NextAction | null;
  progressPct?: number;
}) {
  return (
    <Card className="skin-hero type-corner-mark p-6 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1.5">
          <p className="font-mono text-xs font-bold uppercase tracking-wider text-muted">
            ماذا أفعل الآن؟
          </p>
          {action?.kind === "lesson" ? (
            <>
              <h2 className="type-card-heading text-[18px] text-ink sm:text-2xl">كمل درسك</h2>
              <p className="line-clamp-2 break-words text-sm font-semibold text-muted">
                {courseName(action.courseTitle)} — {action.lessonTitle}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1.5">
                {action.videoTitle && action.videoTitle !== action.lessonTitle ? (
                  <Badge tone="muted">{action.videoTitle}</Badge>
                ) : null}
                {typeof progressPct === "number" && (
                  <span className="font-mono text-xs font-bold text-white">{progressPct}%</span>
                )}
              </div>
            </>
          ) : action?.kind === "exam" ? (
            <>
              <h2 className="type-card-heading text-[18px] text-ink sm:text-2xl">ابدأ الاختبار</h2>
              <p className="line-clamp-2 break-words text-sm font-semibold text-muted">
                {courseName(action.courseTitle)} — {action.examTitle}
              </p>
              <div className="pt-1.5">
                <Badge tone="outline">اختبار متاح</Badge>
              </div>
            </>
          ) : (
            <>
              <h2 className="type-card-heading text-[18px] text-ink sm:text-2xl">اشترك في أول كورس.</h2>
              <p className="text-sm font-semibold text-muted">
                اختار كورس من المتاح، وأول درس هيستناك هنا.
              </p>
            </>
          )}
        </div>

        <div className="shrink-0">
          {action ? (
            <Link href={action.href} className={buttonStyles("primary", "md")}>
              <Play size={15} fill="currentColor" />
              متابعة
            </Link>
          ) : (
            <Link href="/courses" className={buttonStyles("primary", "md")}>
              تصفح الكورسات
            </Link>
          )}
        </div>
      </div>
    </Card>
  );
}

/* ── 2. MY LEARNING ─────────────────────────────────────────────────────── */

export function MyLearningList({
  enrollments,
  viewAll,
}: {
  enrollments: LearningCardEnrollment[];
  viewAll?: boolean;
}) {
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="type-section-heading">
          كورساتي{" "}
          {enrollments.length > 0 && (
            <span className="font-mono text-xs font-bold text-muted">({enrollments.length})</span>
          )}
        </h2>
        {viewAll && enrollments.length > 0 ? (
          <Link href="/dashboard/courses" className="inline-flex min-h-11 items-center text-sm font-bold text-brand hover:underline">
            عرض الكل ←
          </Link>
        ) : (
          <Link href="/courses" className="inline-flex min-h-11 items-center text-sm font-bold text-brand hover:underline">
            + كورس جديد
          </Link>
        )}
      </div>

      {enrollments.length === 0 ? (
        <EmptyState
          icon={<BookOpen size={20} />}
          title="لسه مفيش كورسات."
          hint="الكارت اللي فوق بيقولك تعمل إيه دلوقتي — اشترك في أول كورس وهتلاقيه هنا."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 [&>*]:min-w-0">
          {enrollments.map((e) => (
            <LearningCard key={e.id} e={e} />
          ))}
        </div>
      )}
    </section>
  );
}

/* ── 3. MY PROGRESS ─────────────────────────────────────────────────────── */

export function ProgressStrip({ stats }: { stats: Stats }) {
  const cells = [
    { label: "متوسط التقدم", value: `${stats.avgProgress}%` },
    { label: "دروس مكتملة", value: stats.videosCompleted },
    { label: "كورسات نشطة", value: stats.coursesCount },
    ...(stats.examsCount > 0 ? [{ label: "اختبارات مُختبرة", value: stats.examsCount }] : []),
  ];

  if (stats.coursesCount === 0) return null;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="type-section-heading">تقدمي</h2>
        <Link href="/dashboard/progress" className="inline-flex min-h-11 items-center text-sm font-bold text-brand hover:underline">
          التفاصيل ←
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 [&>*]:min-w-0">
        {cells.map((c) => (
          <Card key={c.label} className="px-4 py-4">
            <span className="block type-stat-display text-2xl">{c.value}</span>
            <span className="mt-0.5 block text-xs font-bold uppercase tracking-tag text-muted">{c.label}</span>
          </Card>
        ))}
      </div>
    </section>
  );
}

/* ── 4. MY EXAMS ────────────────────────────────────────────────────────── */

export function ExamsCard({ exams }: { exams: ExamItem[] }) {
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="type-section-heading">اختباراتي</h2>
        {exams.length > 0 && (
          <Link href="/dashboard/exams" className="inline-flex min-h-11 items-center text-sm font-bold text-brand hover:underline">
            الكل ←
          </Link>
        )}
      </div>

      <Card className="divide-y divide-line">
        {exams.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm font-semibold text-muted">لا توجد اختبارات قريبة.</p>
        ) : (
          exams.slice(0, 3).map((exam) => {
            const attempted = exam.status !== null;
            return (
              <div
                key={exam.id}
                className="flex flex-col gap-2 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
              >
                <div className="min-w-0">
                  <p className="line-clamp-2 break-words text-sm font-bold text-ink">{exam.title}</p>
                  <p className="mt-0.5 line-clamp-2 break-words text-xs font-semibold text-muted">
                    {courseName(exam.courseTitle)}
                    <span className="mx-1.5 text-line-strong">·</span>
                    <Clock size={10} className="inline align-[-1px]" /> {exam.durationMin} د
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2 self-start sm:self-auto">
                  {attempted ? (
                    <span className="font-mono text-xs font-bold text-success">
                      {exam.status!.bestScore}/{exam.status!.bestTotal}
                    </span>
                  ) : (
                    <Badge tone="outline">متاح</Badge>
                  )}
                  <Link
                    href={`/dashboard/exams/${exam.id}`}
                    className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-brand hover:underline"
                  >
                    {attempted ? "إعادة" : "ابدأ"}
                    <ArrowLeft size={12} />
                  </Link>
                </div>
              </div>
            );
          })
        )}
      </Card>
    </section>
  );
}
