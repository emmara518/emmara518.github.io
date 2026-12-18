import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Award,
  BookOpen,
  ChevronDown,
  ClipboardList,
  Clock,
  Download,
  FileText,
  Lock,
  PlayCircle,
  User,
} from "lucide-react";
import { EnrollPanel } from "@/components/enroll-panel";
import { getSessionUser } from "@/lib/auth";
import { courseStats, getCourseBySlug, getCourseCurriculum } from "@/lib/services/catalog.service";
import { hasActiveSubscription } from "@/lib/services/billing.service";
import { courseCover } from "@/lib/cover";
import { formatDuration, formatEGP } from "@/lib/format";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const AR_DATE = new Intl.DateTimeFormat("ar-EG", { dateStyle: "long" });

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const course = await getCourseBySlug(slug);
  /* notFound() from the page body runs after the response has started
     streaming, so a missing course answered 200 with the not-found screen.
     Metadata is resolved before the body, so the status is settled here. */
  if (!course || course.status !== "published") notFound();
  return { title: course.title };
}

/** Stat pill from the reference course header: icon + count + label. */
function Pill({
  icon,
  value,
  label,
  tone,
}: {
  icon: React.ReactNode;
  value: number | string;
  label: string;
  tone: "cyan" | "yellow" | "blue" | "pink";
}) {
  const tones = {
    cyan: "bg-[#22D3EE]",
    yellow: "bg-[#FDE047]",
    blue: "bg-[#60A5FA]",
    pink: "bg-sr-blush",
  } as const;
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full ${tones[tone]} px-3 py-1.5 text-xs font-bold text-[#0F172A] sm:text-sm`}
    >
      {icon}
      <bdi dir="ltr" className="tabular-nums">{value}</bdi>
      {label}
    </span>
  );
}

export default async function CourseDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const course = await getCourseBySlug(slug);
  if (!course || course.status !== "published") notFound();

  const [curriculum, user, stats] = await Promise.all([
    getCourseCurriculum(course.id),
    getSessionUser(),
    courseStats(course.id),
  ]);
  const owned = user ? await hasActiveSubscription(user.id, course.id) : false;

  const totalSeconds = curriculum.lessons.reduce(
    (s, l) => s + l.videos.reduce((x, v) => x + v.durationSec, 0),
    0,
  );
  const videosCount = curriculum.lessons.reduce((s, l) => s + l.videos.length, 0);
  const coverImage = courseCover(course);
  const gradeSlug = slugifyGrade(course.gradeName);
  const discounted =
    course.priceBeforeDiscountCents && course.priceBeforeDiscountCents > course.priceCents
      ? course.priceBeforeDiscountCents
      : null;

  return (
    <main className="site-ref min-h-screen pt-20">
      {/* ── Course header banner ───────────────────────────────── */}
      <section className="mx-auto max-w-[1425px] px-2 pt-10">
        <div className="relative min-h-[723px] overflow-hidden rounded-[6px] bg-gradient-to-l from-sr-primary to-[#F43F5E] px-8 py-24 text-white">
          <nav className="mb-5 flex flex-wrap items-center gap-2 text-xs text-white/85 sm:text-sm" aria-label="مسار">
            <Link href="/" className="hover:underline">
              الرئيسية
            </Link>
            <span aria-hidden>/</span>
            <Link href={gradeSlug ? `/years/${gradeSlug}` : "/courses"} className="hover:underline">
              {course.gradeName}
            </Link>
            <span aria-hidden>/</span>
            <span className="font-bold">{course.subjectName}</span>
          </nav>

          <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <Pill icon={<PlayCircle size={14} />} value={`+${videosCount}`} label="فيديوهات" tone="cyan" />
            <Pill icon={<ClipboardList size={14} />} value={`+${stats.examsCount}`} label="امتحانات" tone="yellow" />
            <Pill icon={<BookOpen size={14} />} value={`+${stats.assignmentsCount}`} label="واجبات" tone="blue" />
            <Pill icon={<FileText size={14} />} value={`+${stats.filesCount}`} label="ملفات" tone="pink" />
          </div>

          <h1 className="mt-6 text-center font-sr-display text-2xl font-bold leading-snug sm:text-start sm:text-4xl">
            {course.title}
          </h1>
          <p className="mt-2 text-center text-sm text-white/90 sm:text-start">{course.summary}</p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-xs sm:justify-start sm:text-sm">
            <span className="inline-flex items-center gap-1.5">
              <span className="text-white/80">تاريخ إنشاء الكورس</span>
              <span className="rounded-full bg-[#60A5FA] px-3 py-1 font-bold text-[#1E293B]">
                {AR_DATE.format(course.createdAt)}
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="text-white/80">آخر تحديث للكورس</span>
              <span className="rounded-full bg-[#FACC15] px-3 py-1 font-bold text-[#1E293B]">
                {AR_DATE.format(course.updatedAt)}
              </span>
            </span>
            {course.haveCertificate ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 font-bold">
                <Award size={14} /> شهادة إتمام
              </span>
            ) : null}
          </div>
        </div>
      </section>

      {/* ── Body ───────────────────────────────────────────────── */}
      <div className="mx-auto grid max-w-[1425px] gap-8 px-2 pb-10 pt-[80px] lg:grid-cols-[440px_1fr]">
        <div className="space-y-8">
          <section className="rounded-[1rem] bg-sr-card p-6 shadow-[var(--sr-shadow)]">
            <h2 className="font-sr-display text-xl font-bold text-sr-ink">عن هذا الكورس</h2>
            <p className="mt-3 text-sm leading-8 text-sr-muted">{course.description}</p>
            <div className="mt-5 flex flex-wrap gap-4 border-t border-sr-line pt-4 text-xs text-sr-muted">
              <span className="inline-flex items-center gap-1.5">
                <User size={14} className="text-sr-primary" /> {course.teacherName}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock size={14} className="text-sr-primary" /> {formatDuration(totalSeconds)} إجمالي المحتوى
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ClipboardList size={14} className="text-sr-primary" /> {stats.questionsCount} سؤال في بنك الأسئلة
              </span>
            </div>
          </section>

          <section className="rounded-[1rem] bg-sr-card p-6 shadow-[var(--sr-shadow)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-sr-display text-xl font-bold text-sr-ink">المحتوى</h2>
              <span className="text-xs text-sr-muted">
                {curriculum.lessons.length} درسًا · {formatDuration(totalSeconds)}
              </span>
            </div>

            <div className="mt-4 divide-y divide-sr-line overflow-hidden rounded-[6px] border border-[#cbd5e1]">
              {curriculum.lessons.map((lesson, i) => {
                const unlocked = owned || lesson.isFreePreview;
                return (
                  <details key={lesson.id} className="group bg-sr-surface" open={i === 0 && unlocked}>
                    <summary className="flex min-h-[107.5px] cursor-pointer list-none items-center gap-3 px-5 py-4 text-sm">
                      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-sr-surface2 text-xs font-bold text-sr-muted">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span className="flex-1 font-bold text-sr-ink">{lesson.title}</span>
                      {lesson.isFreePreview && !owned ? (
                        <span className="rounded-full bg-sr-teal/15 px-2 py-0.5 text-[11px] font-bold text-sr-teal">
                          معاينة مجانية
                        </span>
                      ) : null}
                      {unlocked ? (
                        <ChevronDown size={16} className="text-sr-muted transition-transform group-open:rotate-180" />
                      ) : (
                        <Lock size={15} className="text-sr-muted" />
                      )}
                    </summary>
                    <div className="space-y-1.5 px-4 pb-4 ps-15">
                      {lesson.videos.map((v) => (
                        <div
                          key={v.id}
                          className="flex items-center justify-between rounded-lg bg-sr-surface2 px-3 py-2 text-xs text-sr-muted"
                        >
                          <span className="inline-flex items-center gap-2">
                            <PlayCircle size={13} className={unlocked ? "text-sr-teal" : "text-sr-muted"} />
                            {v.title}
                          </span>
                          <span className="tabular-nums">{formatDuration(v.durationSec)}</span>
                        </div>
                      ))}
                      {unlocked ? (
                        <Link
                          href={`/dashboard/courses/${course.slug}?lesson=${i + 1}`}
                          className="mt-2 inline-block text-xs font-bold text-sr-primary hover:underline"
                        >
                          {owned ? "افتح الدرس" : "شاهد مجانًا"} ←
                        </Link>
                      ) : (
                        <p className="text-xs text-sr-muted">محتوى الدرس متاح لمشتركي الكورس.</p>
                      )}
                    </div>
                  </details>
                );
              })}
            </div>
          </section>

          <section className="grid gap-5 md:grid-cols-2">
            <div className="rounded-[1rem] bg-sr-card p-6 shadow-[var(--sr-shadow)]">
              <h2 className="inline-flex items-center gap-2 font-sr-display text-lg font-bold text-sr-ink">
                <ClipboardList size={18} className="text-sr-primary" /> الاختبارات
              </h2>
              <ul className="mt-4 space-y-2 text-sm">
                {curriculum.exams.length === 0 ? (
                  <li className="text-sr-muted">تُضاف الاختبارات قريبًا.</li>
                ) : (
                  curriculum.exams.map((e) => (
                    <li key={e.id} className="flex items-center justify-between gap-3 rounded-xl bg-sr-surface2 px-4 py-3">
                      <span className="text-sr-ink">{e.title}</span>
                      <span className="text-xs tabular-nums text-sr-muted">
                        {e.questionsCount} سؤال · {e.durationMin} د
                      </span>
                    </li>
                  ))
                )}
              </ul>
            </div>

            <div className="rounded-[1rem] bg-sr-card p-6 shadow-[var(--sr-shadow)]">
              <h2 className="inline-flex items-center gap-2 font-sr-display text-lg font-bold text-sr-ink">
                <FileText size={18} className="text-sr-primary" /> ملفات الكورس
              </h2>
              <ul className="mt-4 space-y-2.5 text-sm">
                {curriculum.files.length === 0 ? (
                  <li className="text-sr-muted">لا توجد ملفات بعد.</li>
                ) : (
                  curriculum.files.map((f) => {
                    const visible = owned || f.isFreePreview;
                    /* The list used to be text only: the memo was named on the page
                       and could not be opened. Delivery stays gated by
                       /api/v1/files/:id (free preview, subscription or staff). */
                    return (
                      <li key={f.id} className="rounded-xl bg-sr-surface2">
                        {visible ? (
                          <a
                            href={`/api/v1/files/${f.id}`}
                            download
                            className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:text-sr-primary"
                          >
                            <span className="inline-flex items-center gap-2 text-sr-ink">
                              <Download size={15} className="shrink-0 text-sr-primary" />
                              {f.title}
                            </span>
                            <span className="font-mono text-xs text-sr-muted">
                              {(f.sizeBytes / 1_000_000).toFixed(1)}MB PDF
                            </span>
                          </a>
                        ) : (
                          <div className="flex items-center justify-between gap-3 px-4 py-3">
                            <span className="text-sr-ink">{f.title}</span>
                            <span className="font-mono text-xs text-sr-muted">للمشتركين</span>
                          </div>
                        )}
                      </li>
                    );
                  })
                )}
              </ul>
            </div>
          </section>
        </div>

        {/* ── Purchase card ─────────────────────────────────────── */}
        <aside id="enroll" className="h-fit space-y-5 lg:sticky lg:top-24">
          <div className="overflow-hidden rounded-[1rem] bg-sr-card shadow-[var(--sr-shadow)]">
            <div className="relative aspect-[16/10]">
              <Image src={coverImage} alt={course.title} fill sizes="360px" className="object-cover" />
            </div>
            {/* their enroll CTA is the violet accent, not the crimson brand */}
            <div
              className="space-y-4 p-5"
              style={{ "--brand": "var(--sr-cta)", "--brand-strong": "#6D28D9" } as React.CSSProperties}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  {discounted ? (
                    <span className="text-xs text-sr-muted line-through">{formatEGP(discounted)}</span>
                  ) : null}
                  <span className="rounded-full bg-[#3B82F6] px-3 py-1 text-sm font-bold text-white">
                    {formatEGP(course.priceCents)}
                  </span>
                </span>
                {owned ? (
                  <span className="rounded-full bg-sr-teal px-3 py-1 text-xs font-bold text-white">مشترك</span>
                ) : null}
              </div>

              <EnrollPanel
                slug={course.slug}
                courseTitle={course.title}
                priceCents={course.priceCents}
                owned={owned}
                loggedIn={Boolean(user)}
              />

              <ul className="space-y-2 border-t border-sr-line pt-4 text-xs text-sr-muted">
                <li className="flex items-center gap-2">
                  <PlayCircle size={14} className="text-sr-teal" /> {videosCount} فيديو · {formatDuration(totalSeconds)}
                </li>
                <li className="flex items-center gap-2">
                  <ClipboardList size={14} className="text-sr-teal" /> {stats.examsCount} امتحان إلكتروني
                </li>
                <li className="flex items-center gap-2">
                  <FileText size={14} className="text-sr-teal" /> {stats.filesCount} ملف مرفق
                </li>
                <li className="flex items-center gap-2">
                  <BookOpen size={14} className="text-sr-teal" /> {stats.assignmentsCount} واجب
                </li>
              </ul>
            </div>
          </div>

          <div className="flex items-center gap-4 rounded-[1rem] bg-sr-card p-5 shadow-[var(--sr-shadow)]">
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-sr-primary text-lg font-extrabold text-white">
              م
            </span>
            <div>
              <p className="text-sm font-bold text-sr-ink">{course.teacherName}</p>
              <p className="text-xs text-sr-muted">معلم الرياضيات — الإعدادية والثانوية</p>
            </div>
          </div>
        </aside>
      </div>

    </main>
  );
}

/** Grade display name → slug used by /years/[grade]. */
function slugifyGrade(name: string): string {
  const map: Record<string, string> = {
    "الصف الأول الإعدادي": "prep-1",
    "الصف الثاني الإعدادي": "prep-2",
    "الصف الثالث الإعدادي": "prep-3",
    "الصف الأول الثانوي": "sec-1",
    "الصف الثاني الثانوي": "sec-2",
    "الصف الثالث الثانوي": "sec-3",
  };
  return map[name] ?? "";
}
