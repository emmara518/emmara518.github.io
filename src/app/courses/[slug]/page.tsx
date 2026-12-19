import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Award, BookOpen, CalendarDays, ChevronDown, ClipboardList, Clock, Download, FileText, HelpCircle, Lock, PlayCircle, User } from "lucide-react";
import { EnrollPanel } from "@/components/enroll-panel";
import { getSessionUser } from "@/lib/auth";
import { courseStats, getCourseBySlug, getCourseCurriculum } from "@/lib/services/catalog.service";
import { hasActiveSubscription } from "@/lib/services/billing.service";
import { courseCover } from "@/lib/cover";
import { formatDuration, formatEGP, sectionsLabel } from "@/lib/format";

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

/**
 * Stat pill from the reference course header.
 *
 * Reference markup (measured on /course/85, 2026-12-19): the pill is a
 * rounded-full row whose first child — the right-hand side in RTL — is a
 * navy badge (`bg-blue-900` = #1E3A8A) holding the plus, then the count, then
 * the icon, and whose second child is the label on the tinted body. Body
 * colours are cyan-400 / yellow-300 / blue-500; «ملفات» is cyan-400 too, not
 * pink. Label ink is slate-900 on cyan/yellow and slate-100 on blue.
 */
function Pill({
  icon,
  value,
  label,
  tone,
}: {
  icon: React.ReactNode;
  value: number | string;
  label: string;
  tone: "cyan" | "yellow" | "blue" | "files" | "violet";
}) {
  const tones = {
    cyan: "bg-[#22D3EE] text-[#0F172A]",
    yellow: "bg-[#FDE047] text-[#0F172A]",
    blue: "bg-[#2563EB] text-[#F1F5F9]",
    files: "bg-[#22D3EE] text-[#0F172A]",
    violet: "bg-[#A78BFA] text-[#0F172A]",
  } as const;
  return (
    <span
      className={`inline-flex h-8 items-stretch overflow-hidden rounded-full shadow-md ${tones[tone]}`}
    >
      <span className="flex items-center gap-1 bg-[#1E3A8A] px-4 text-white">
        <span className="text-xl leading-none">+</span>
        <span className="text-xl font-bold leading-none tabular-nums">{value}</span>
        <span className="grid place-items-center text-[14px] leading-none text-yellow-300">{icon}</span>
      </span>
      <span className="flex items-center px-3 text-[13px] leading-none sm:text-sm">{label}</span>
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
  /* Imported courses carry the source id where the description belongs: the
     first imported course stores "47878" in that column, so its banner showed
     a bare number under the title. A description that is only digits is an
     import artefact, not copy — it renders as empty, never as the number. */
  const description = /^\d+$/.test((course.description ?? "").trim()) ? "" : course.description;
  const discounted =
    course.priceBeforeDiscountCents && course.priceBeforeDiscountCents > course.priceCents
      ? course.priceBeforeDiscountCents
      : null;

  return (
    <main className="site-ref min-h-screen pt-20">
      {/* ── Course header banner ─────────────────────────────────
          Geometry copied from the reference /course/85 at 1440 (2026-12-19):
          box 1393×724 at x=16,y=120 — rounded-md, px-8, pt-24, pb-56, bg-rose-600,
          a 20% wave pattern over it and a rose-500 gradient from transparent on
          the left. Content is space-y-6: pills, title (24px → 32px), description,
          dates. The reference has no breadcrumb here and no cover in the banner. */}
      <section className="w-full px-2 py-10 sm:px-10 lg:px-4">
        <div className="relative overflow-hidden rounded-[6px] bg-[#E11D48] px-8 pb-56 pt-24 text-slate-100">
          <div
            aria-hidden
            className="absolute inset-0 bg-[url('/brand/bg-section.png')] bg-cover bg-center opacity-20"
          />
          <div
            aria-hidden
            className="absolute inset-0"
            style={{
              backgroundImage:
                "linear-gradient(90deg, rgba(0,0,0,0) 0%, #F43F5E 50%, #F43F5E 100%)",
            }}
          />

          <div className="relative z-10 space-y-6">
            {/* Zero pills are noise — the same rule as the stats rows below. */}
            <div className="flex flex-wrap gap-2 sm:gap-3">
              {videosCount > 0 ? <Pill icon={<PlayCircle size={14} />} value={videosCount} label="فيديوهات" tone="cyan" /> : null}
              {totalSeconds > 0 ? <Pill icon={<Clock size={14} />} value={formatDuration(totalSeconds)} label="ساعات" tone="violet" /> : null}
              {stats.questionsCount > 0 ? <Pill icon={<HelpCircle size={14} />} value={stats.questionsCount} label="اجمالي الاسئلة" tone="blue" /> : null}
              {stats.examsCount > 0 ? <Pill icon={<ClipboardList size={14} />} value={stats.examsCount} label="امتحانات" tone="yellow" /> : null}
              {stats.assignmentsCount > 0 ? <Pill icon={<BookOpen size={14} />} value={stats.assignmentsCount} label="واجبات" tone="blue" /> : null}
              {stats.filesCount > 0 ? <Pill icon={<FileText size={14} />} value={stats.filesCount} label="ملفات" tone="files" /> : null}
            </div>

            <h1 className="font-sr-display text-2xl font-bold leading-normal sm:text-[32px] sm:leading-12">
              {course.title}
            </h1>

            {description ? (
              <p className="whitespace-pre-line text-[15px] leading-6 text-slate-100 sm:text-base">
                {description}
              </p>
            ) : null}

            <div className="flex flex-col gap-1 text-[12px] sm:flex-row sm:flex-wrap sm:items-center sm:gap-4 sm:text-[13px]">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays size={13} aria-hidden />
                <span className="font-bold underline">تاريخ انشاء الكورس</span>
                <span className="rounded-full bg-[#60A5FA] px-3 py-0.5 text-[#0F172A] opacity-90">
                  {AR_DATE.format(course.createdAt)}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays size={13} aria-hidden />
                <span className="font-bold underline">آخر تحديث للكورس</span>
                <span className="rounded-full bg-[#FACC15] px-3 py-0.5 text-[#0F172A] opacity-90">
                  {AR_DATE.format(course.updatedAt)}
                </span>
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ── Body ─────────────────────────────────────────────────
          The reference's cover block is not in the banner: it is a 407×229
          poster at x=49, y=693 — 191px above the section that starts under the
          banner, so it overlaps the banner's bottom by 151px. With no cover the
          block is not rendered at all: an empty white rectangle reads as a
          broken element, not as parity. */}
      {course.coverImageUrl ? (
        <div className="mx-auto w-full max-w-[1425px] px-2 sm:px-10 lg:px-4">
          <div className="relative ms-auto -mt-[191px] h-[229px] w-[407px] max-w-full overflow-hidden rounded-md bg-sr-card shadow-[var(--sr-shadow)] sm:me-[25px]">
            <Image
              src={coverImage}
              alt={course.title}
              fill
              sizes="407px"
              className="object-cover"
            />
          </div>
        </div>
      ) : null}

      <div className="mx-auto grid max-w-[1425px] gap-8 px-2 pb-10 pt-10 lg:grid-cols-[440px_1fr]">
        <div className="space-y-8">
          <section className="rounded-[1rem] bg-sr-card p-6 shadow-[var(--sr-shadow)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-sr-display text-xl font-bold text-sr-ink">المحتوى</h2>
              <span className="text-xs text-sr-muted">
                {sectionsLabel(curriculum.lessons.length)} · {formatDuration(totalSeconds)}
                {/* a zero question count is noise, same rule as the pills */}
                {stats.questionsCount > 0 ? <> · اجمالي الاسئلة {stats.questionsCount}</> : null}
              </span>
            </div>

            <div className="mt-4 divide-y divide-sr-line overflow-hidden rounded-[6px] border border-[#cbd5e1]">
              {curriculum.lessons.map((lesson, i) => {
                const unlocked = owned || lesson.isFreePreview;
                return (
                  <details key={lesson.id} className="group bg-sr-surface">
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

          {/* An empty section with "coming soon" is a promise, not content:
              when both lists are empty the whole row disappears. */}
          {curriculum.exams.length > 0 || curriculum.files.length > 0 ? (
          <section className="grid gap-5 md:grid-cols-2">
            {curriculum.exams.length > 0 ? (
            <div className="rounded-[1rem] bg-sr-card p-6 shadow-[var(--sr-shadow)]">
              <h2 className="inline-flex items-center gap-2 font-sr-display text-lg font-bold text-sr-ink">
                <ClipboardList size={18} className="text-sr-primary" /> الاختبارات
              </h2>
              <ul className="mt-4 space-y-2 text-sm">
                {(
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
            ) : null}

            {curriculum.files.length > 0 ? (
            <div className="rounded-[1rem] bg-sr-card p-6 shadow-[var(--sr-shadow)]">
              <h2 className="inline-flex items-center gap-2 font-sr-display text-lg font-bold text-sr-ink">
                <FileText size={18} className="text-sr-primary" /> ملفات الكورس
              </h2>
              <ul className="mt-4 space-y-2.5 text-sm">
                {(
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
            ) : null}
          </section>
          ) : null}
        </div>

        {/* ── Purchase card ─────────────────────────────────────── */}
        <aside id="enroll" className="h-fit space-y-5 lg:sticky lg:top-24">
          <div className="overflow-hidden rounded-[1rem] bg-sr-card shadow-[var(--sr-shadow)]">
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
                  {/* The reference prints the amount and the unit as two
                      elements: «400.00» then «جنيهًا». */}
                  <span className="inline-flex items-baseline gap-1 rounded-full bg-[#2563EB] px-3 py-1 text-sm font-bold text-white">
                    <span className="tabular-nums">{(course.priceCents / 100).toFixed(2)}</span>
                    <span>جنيهًا</span>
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

              {/* Removed: this list repeated the pills above the title
                  («8 فيديو · 2 س 46 د / 2 ملف مرفق») right next to the price.
                  The pills already carry the same counts. */}
              <ul className="hidden space-y-2 border-t border-sr-line pt-4 text-xs text-sr-muted">
                {videosCount > 0 ? (
                  <li className="flex items-center gap-2">
                    <PlayCircle size={14} className="text-sr-teal" /> {videosCount} فيديو · {formatDuration(totalSeconds)}
                  </li>
                ) : null}
                {stats.examsCount > 0 ? (
                  <li className="flex items-center gap-2">
                    <ClipboardList size={14} className="text-sr-teal" /> {stats.examsCount} امتحان إلكتروني
                  </li>
                ) : null}
                {stats.filesCount > 0 ? (
                  <li className="flex items-center gap-2">
                    <FileText size={14} className="text-sr-teal" /> {stats.filesCount} ملف مرفق
                  </li>
                ) : null}
                {stats.assignmentsCount > 0 ? (
                  <li className="flex items-center gap-2">
                    <BookOpen size={14} className="text-sr-teal" /> {stats.assignmentsCount} واجب
                  </li>
                ) : null}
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
