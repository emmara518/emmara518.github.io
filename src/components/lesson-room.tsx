"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronLeft, CircleCheckBig as CircleOkIcon, CirclePlay, ClipboardList, Download, EyeOff, FileText, Link2, ListVideo, LoaderCircle as Loader2, Lock } from "lucide-react";
import { Badge, Card, Progress, buttonStyles } from "./ui";

/** The seed ships YouTube's public demo clip; a lesson still pointing at it has no real video. */
const PLACEHOLDER_VIDEO_ID = "M7lc1UVf-VE";
import { formatDuration } from "@/lib/format";
import { cn } from "@/lib/utils";

type RoomVideo = {
  id: string;
  title: string;
  youtubeVideoId: string | null;
  durationSec: number;
  completed: boolean;
  viewCount: number;
  /** Remaining allowed opens — null = unlimited. */
  viewsLeft: number | null;
  /** enroll | sequence | views — why this video is locked. */
  lockReason: string | null;
};
type RoomLesson = {
  id: string;
  title: string;
  isFreePreview: boolean;
  unlocked: boolean;
  videos: RoomVideo[];
};
export type LearningRoomData = {
  course: {
    id: string;
    slug: string;
    title: string;
    gradeName: string;
    subjectName: string;
    teacherName: string;
    requireSequentialProgress: boolean;
  };
  enrolled: boolean;
  lessons: RoomLesson[];
  exams: { id: string; title: string; durationMin: number; type: string; questionsCount: number }[];
  files: { id: string; title: string; kind: string; storageKey: string; sizeBytes: number; isFreePreview: boolean }[];
  stats: { totalVideos: number; completedVideos: number; percent: number };
};

export function LessonRoom({
  room,
  initialVideoId,
  lockedLesson = null,
  shownLesson = null,
  courseSlug = "",
}: {
  room: LearningRoomData;
  initialVideoId: string | null;
  /** A lesson the URL asked for that this student cannot open. */
  lockedLesson?: { title: string; number: number; missing?: boolean } | null;
  /** The lesson the room actually opened, so the address bar can stop lying. */
  shownLesson?: number | null;
  courseSlug?: string;
}) {
  const router = useRouter();
  const [currentId, setCurrentId] = useState<string | null>(initialVideoId);
  /* A locked video used to be a dead row: disabled, no words, nothing happened.
     The press now answers with the same notice the lesson banner uses. */
  const [blockedNotice, setBlockedNotice] = useState<string | null>(null);
  const [completedIds, setCompletedIds] = useState<Set<string>>(
    () => new Set(room.lessons.flatMap((l) => l.videos.filter((v) => v.completed).map((v) => v.id))),
  );
  const [busy, setBusy] = useState(false);
  const [viewNotice, setViewNotice] = useState<string | null>(null);
  const playlistRef = useRef<HTMLDivElement>(null);

  const flat: RoomVideo[] = room.lessons.flatMap((l) => l.videos);
  const current = flat.find((v) => v.id === currentId) ?? null;
  const unlockedFlat = flat.filter((v) => v.youtubeVideoId);
  const currentIdx = unlockedFlat.findIndex((v) => v.id === currentId);
  const nextLesson = currentIdx >= 0 ? unlockedFlat[currentIdx + 1] ?? null : null;
  const currentLessonId = current
    ? (room.lessons.find((l) => l.videos.some((v) => v.id === current.id))?.id ?? null)
    : null;
  const [openLessonId, setOpenLessonId] = useState<string | null>(null);
  const effectiveOpenId = openLessonId ?? currentLessonId;

  function scrollToPlaylist() {
    playlistRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* The URL asked for a lesson this student cannot open; the room opened the
     free one instead, so the address bar is corrected to match what is on
     screen (it used to keep lesson=3 while showing lesson 1). */
  useEffect(() => {
    if (!lockedLesson || !shownLesson) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("lesson") === String(shownLesson)) return;
    url.searchParams.set("lesson", String(shownLesson));
    window.history.replaceState(null, "", url.toString());
  }, [lockedLesson, shownLesson]);

  /* Count one view each time a video is opened; refresh if the limit is hit. */
  useEffect(() => {
    if (!current?.youtubeVideoId) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/v1/videos/${current.id}/view`, { method: "POST" });
        const json = await res.json().catch(() => null);
        if (cancelled) return;
        if (!json?.ok) {
          setViewNotice(json?.error?.message ?? "تعذّر تسجيل المشاهدة");
          if (json?.error?.code === "VIEW_LIMIT_REACHED") router.refresh();
        } else {
          setViewNotice(null);
          if (typeof json.data?.viewsLeft === "number") router.refresh();
        }
      } catch {
        if (!cancelled) setViewNotice("مشكلة في الاتصال بالسيرفر");
      }
    })();
    return () => {
      cancelled = true;
    };
    // current.id / current.youtubeVideoId are derived from currentId; we
    // intentionally only re-run on currentId changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentId, router]);

  const doneCount = completedIds.size;
  const total = room.stats.totalVideos;
  const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;

  function lockLabel(v: RoomVideo): string {
    if (v.lockReason === "sequence") return "أكمل الفيديو السابق أولاً";
    if (v.lockReason === "views") return "انتهت عدد المشاهدات";
    return "يتطلب اشتراكاً";
  }

  async function markComplete() {
    if (!current) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/videos/${current.id}/progress`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoId: current.id, watchedSeconds: current.durationSec, completed: true }),
      });
      const json = await res.json();
      if (json.ok) {
        setCompletedIds((prev) => new Set(prev).add(current.id));
        const idx = unlockedFlat.findIndex((v) => v.id === current.id);
        const next = unlockedFlat[idx + 1];
        if (next) setCurrentId(next.id);
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    // Long study session: the room sits on warm cream, not the cool app chrome.
    <div className="site-ref -mx-4 -mt-4 space-y-6 bg-sr-surface px-4 py-4 sm:mx-0 sm:mt-0 sm:rounded-[6px] sm:px-6 sm:py-5">
      {/* header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="brand">{room.course.subjectName}</Badge>
            <Badge tone="gold">{room.course.gradeName}</Badge>
            {!room.enrolled ? <Badge tone="success">وضع المعاينة المجانية</Badge> : null}
          </div>
          <h1 className="type-headline-display">{room.course.title}</h1>
          <div className="type-flourish" aria-hidden />
        </div>
        <Link href="/dashboard" className={buttonStyles("outline", "sm")}>
          ← عودة للوحة
        </Link>
      </div>

      {lockedLesson ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-4 rounded-[6px] border border-sr-primary/40 bg-sr-blush/40 px-4 py-4 text-sm text-sr-ink"
        >
          <p className="leading-7">
            {lockedLesson.missing ? (
              <>الدرس رقم <b>{lockedLesson.number}</b> مش موجود في الكورس — بتشوف الدرس المجاني دلوقتي.</>
            ) : (
              <>الدرس اللي طلبته «<b>{lockedLesson.title}</b>» للمشتركين — بتشوف الدرس المجاني دلوقتي.</>
            )}
          </p>
          {courseSlug ? (
            <Link href={`/courses/${courseSlug}`} className={buttonStyles("primary", "sm")}>
              اشترك للفتح
            </Link>
          ) : null}
        </div>
      ) : null}

      {blockedNotice ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-4 rounded-[6px] border border-sr-primary/40 bg-sr-blush/40 px-4 py-4 text-sm text-sr-ink"
        >
          <p className="leading-7">{blockedNotice}</p>
          <button
            type="button"
            onClick={() => setBlockedNotice(null)}
            className={buttonStyles("outline", "sm")}
          >
            تمام
          </button>
        </div>
      ) : null}

      {/* progress strip */}
      <Card className="type-corner-mark flex flex-wrap items-center gap-4 p-4">
        <span className="font-mono text-[18px] font-bold text-sr-primary">{pct}%</span>
        <Progress value={pct} className="min-w-40 flex-1" />
        <span className="font-mono text-sm text-sr-muted">
          أكملت <span className="tabular-nums">{doneCount}</span> من <span className="tabular-nums">{total}</span> درس
        </span>
      </Card>

      {flat.length === 0 || unlockedFlat.length === 0 ? (
        /* Three different situations used to print one sentence — «هذا الكورس
           مقفل» — so a student with a paid subscription opened a course with no
           videos yet and was told to subscribe. The room now says which of the
           three it is, and only asks for money when money is the reason. */
        <Card className="type-corner-mark grid place-items-center gap-4 p-14 text-center">
          <Lock size={26} className="text-sr-muted" />
          <div className="type-flourish" aria-hidden />
          {flat.length === 0 ? (
            <>
              <p className="font-bold">الكورس لسه مفيهوش دروس</p>
              <p className="max-w-md text-[18px] leading-7 text-sr-muted">
                {room.enrolled
                  ? "اشتراكك محفوظ — الدروس هتظهر هنا أول ما المستر يضيفها."
                  : "المستر لسه بيجهّز دروس الكورس ده."}
              </p>
            </>
          ) : room.enrolled ? (
            <>
              <p className="font-bold">فيديوهات الكورس لسه مش مرفوعة</p>
              <p className="max-w-md text-[18px] leading-7 text-sr-muted">
                اشتراكك شغال — الفيديوهات هتشتغل أول ما تترفع.
              </p>
            </>
          ) : (
            <>
              <p className="font-bold">هذا الكورس مقفل</p>
              <p className="max-w-md text-[18px] leading-7 text-sr-muted">اشترك في الكورس للوصول إلى جميع الدروس والفيديوهات والاختبارات.</p>
            </>
          )}
          {room.enrolled ? null : (
            <Link href={`/courses/${room.course.slug}`} className={buttonStyles("primary", "md")}>
              الاشتراك في الكورس
            </Link>
          )}
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          {/* player column */}
          <div className="space-y-4">
            {/* Mobile jump-to-playlist pill — sticky just below the topbar. */}
            <div className="sticky top-14 z-10 -mx-1 lg:hidden">
              <button
                type="button"
                onClick={scrollToPlaylist}
                className="inline-flex items-center gap-2 rounded-full border border-[#cbd5e1] bg-sr-card px-4 py-2 text-sm font-bold text-sr-ink shadow-sm hover:border-sr-primary hover:text-sr-primary"
              >
                <ListVideo size={13} />
                قائمة الدروس
                <ChevronDown size={13} />
              </button>
            </div>
            {current?.youtubeVideoId ? (
              <>
                {current.youtubeVideoId === PLACEHOLDER_VIDEO_ID ||
                !/^[A-Za-z0-9_-]{11}$/.test(current.youtubeVideoId) ? (
                  <div className="grid place-items-center rounded-[6px] border border-[#cbd5e1] bg-sr-surface2 px-6 py-16 text-center">
                    <p className="type-card-heading text-sr-ink">الدرس هيتضاف قريبًا</p>
                    <p className="mt-2 max-w-sm text-sm text-sr-muted">
                      الفيديو لسه مش مرفوع. أول ما المستر يرفعه هيظهر هنا تلقائيًا.
                    </p>
                  </div>
                ) : (
                <div className="video-frame">
                  <iframe
                    key={current.id}
                    src={`https://www.youtube-nocookie.com/embed/${current.youtubeVideoId}?rel=0&modestbranding=1`}
                    title={current.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
                )}
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="font-bold">{current.title}</p>
                    <p className="mt-0.5 font-mono text-xs text-sr-muted">
                      {formatDuration(current.durationSec)}
                      {current.youtubeVideoId === PLACEHOLDER_VIDEO_ID ? " · الفيديو لسه مش مرفوع" : " · فيديو من يوتيوب"}
                    </p>
                    {room.course.requireSequentialProgress && (
                      <p className="mt-1 inline-flex items-center gap-2 rounded-[6px] bg-sr-blush px-2 py-2 text-xs font-bold text-sr-primary">
                        <Link2 size={11} /> كورس متسلسل — الفيديو التالي يُفتح بعد إكمال هذا
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {completedIds.has(current.id) ? (
                      <span className="inline-flex items-center gap-2 rounded-[6px] bg-success/10 px-2 py-2 text-sm font-bold text-success">
                        <CircleOkIcon size={16} /> تم إكمال الدرس
                      </span>
                    ) : (
                      <button
                        onClick={markComplete}
                        disabled={busy}
                        className={cn(buttonStyles("gold", "sm"), "hidden lg:inline-flex")}
                      >
                        {busy ? <Loader2 size={14} className="animate-spin" /> : <CircleOkIcon size={14} />}
                        إكمال والتالي
                      </button>
                    )}
                  </div>
                </div>
                {viewNotice && (
                  <p className="flex items-center gap-2 rounded-[6px] border border-danger/30 bg-danger/10 px-4 py-2 text-xs font-bold text-danger">
                    <EyeOff size={14} /> {viewNotice}
                  </p>
                )}
                {current.viewsLeft != null && (
                  <p className="text-xs font-bold tabular-nums text-sr-muted">
                    المشاهدات المتبقية لهذا الفيديو:{" "}
                    <span className={cn("font-bold", current.viewsLeft <= 1 ? "text-danger" : "text-sr-primary")}>
                      {current.viewsLeft}
                    </span>
                  </p>
                )}
              </>
            ) : (
              <Card className="grid place-items-center p-14 text-sr-muted">اختر درسًا من القائمة</Card>
            )}

            {/* exams + files */}
            <div className="grid gap-4 md:grid-cols-2">
              <Card className="space-y-4 p-6">
                <h3 className="type-card-heading">
                  <ClipboardList size={16} className="text-[var(--gold-ink)]" /> اختبارات الكورس
                </h3>
                <ul className="space-y-2 text-[18px]">
                  {room.exams.map((e) => (
                    <li key={e.id} className="flex items-center justify-between rounded-[6px] bg-sr-surface2/60 px-4 py-2">
                      <span>{e.title}</span>
                      {room.enrolled ? (
                        <Link href={`/dashboard/exams/${e.id}`} className="text-sm font-bold text-sr-primary hover:underline">
                          ابدأ ←
                        </Link>
                      ) : (
                        <Lock size={13} className="text-sr-muted" />
                      )}
                    </li>
                  ))}
                </ul>
              </Card>
              {room.files.length > 0 ? (
              <Card className="space-y-4 p-6">
                <h3 className="type-card-heading">
                  <FileText size={16} className="text-sr-primary" /> الملفات والمذكرات
                </h3>
                <ul className="space-y-2 text-[18px]">
                  {room.files.map((f) => (
                    <li key={f.id} className="flex items-center justify-between gap-4 rounded-[6px] bg-sr-surface2/60 px-4 py-2">
                      <span>{f.title}</span>
                      <span className="flex items-center gap-4">
                        {f.sizeBytes > 0 ? (
                          <span className="font-mono text-xs text-sr-muted">
                            {f.sizeBytes >= 1_000_000
                              ? `${(f.sizeBytes / 1_000_000).toFixed(1)} ميجا`
                              : `${Math.max(1, Math.round(f.sizeBytes / 1000))} كيلو`}
                          </span>
                        ) : null}
                        {/* The row used to be a label with no way to open the file. */}
                        <a
                          href={`/api/v1/files/${f.id}`}
                          download
                          className="inline-flex items-center gap-2 rounded-[4px] border border-sr-line px-2 py-2 text-xs font-bold text-sr-primary hover:bg-sr-surface2"
                        >
                          <Download size={13} aria-hidden /> تحميل
                        </a>
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>
              ) : null}
            </div>
          </div>

          {/* playlist column */}
          <div ref={playlistRef} className="scroll-mt-20 lg:sticky lg:top-24">
          <Card className="h-fit max-h-[72vh] overflow-y-auto">
            <div className="border-b border-[#cbd5e1] p-4">
              <p className="type-subhead-roman">قائمة التشغيل · {room.course.teacherName}</p>
            </div>
            <div className="divide-y divide-line">
              {room.lessons.map((lesson, li) => {
                const isOpen = effectiveOpenId === lesson.id;
                return (
                  <div key={lesson.id}>
                    <button
                      type="button"
                      /* A locked lesson opened to an empty list — the row read as
                         a dead button. It answers with the reason instead. */
                      onClick={() => {
                        if (!lesson.unlocked) {
                          setBlockedNotice(`«${lesson.title}» — اشترك لفتح الدرس ده`);
                          return;
                        }
                        setBlockedNotice(null);
                        setOpenLessonId(isOpen ? null : lesson.id);
                      }}
                      aria-expanded={isOpen}
                      className="flex w-full items-center gap-2 bg-sr-surface2/50 px-4 py-4 text-start hover:bg-sr-surface2"
                    >
                      <span className="font-mono text-xs font-bold text-sr-muted">{String(li + 1).padStart(2, "0")}</span>
                      <p className="flex-1 text-[18px] font-bold">{lesson.title}</p>
                      {lesson.isFreePreview && !room.enrolled ? <Badge tone="success">مجاني</Badge> : null}
                      {!lesson.unlocked ? <Lock size={12} className="text-sr-muted" /> : null}
                      <ChevronDown
                        size={14}
                        className={cn("shrink-0 text-sr-muted transition-transform", isOpen && "rotate-180")}
                      />
                    </button>
                    {isOpen ? (
                      <div className="divide-y divide-line">
                        {lesson.videos.map((v) => {
                          const isCurrent = v.id === currentId;
                          const done = completedIds.has(v.id);
                          const playable = Boolean(v.youtubeVideoId);
                          const isSequenceLocked = v.lockReason === "sequence";
                          return (
                            <button
                              key={v.id}
                              aria-disabled={!playable}
                              onClick={() => {
                                if (!playable) {
                                  setBlockedNotice(`«${v.title}» — ${lockLabel(v)}`);
                                  return;
                                }
                                setBlockedNotice(null);
                                setCurrentId(v.id);
                              }}
                              title={!playable ? lockLabel(v) : v.title}
                              className={cn(
                                "flex w-full items-center gap-4 px-4 py-4 text-start transition-colors",
                                isCurrent ? "bg-[var(--brand-soft)]" : "hover:bg-sr-surface2/60",
                                !playable && "cursor-pointer opacity-60",
                              )}
                            >
                              {done ? (
                                <CircleOkIcon size={15} className="shrink-0 text-success" />
                              ) : playable ? (
                                <CirclePlay size={15} className={cn("shrink-0", isCurrent ? "text-sr-primary" : "text-sr-muted")} />
                              ) : (
                                <Lock size={13} className="shrink-0 text-sr-muted" />
                              )}
                              <span className={cn("flex-1 text-[18px] leading-6", isCurrent && "font-bold text-[var(--lesson-current-ink)]")}>
                                {v.title}
                                {!playable && (
                                  <span className="mt-0.5 block text-xs font-semibold normal-case text-sr-muted">
                                    {lockLabel(v)}
                                  </span>
                                )}
                              </span>
                              {isSequenceLocked ? null : (
                                <span className={cn("font-mono text-xs", isCurrent ? "text-[var(--lesson-current-muted)]" : "text-sr-muted")}>{formatDuration(v.durationSec)}</span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </Card>
          </div>
        </div>
      )}

      {/* Mobile bottom action bar — fixed, only when a video is playable. */}
      {current?.youtubeVideoId ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#cbd5e1] bg-sr-card p-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-lift lg:hidden">
          <div className="mx-auto flex max-w-md items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-sr-ink">{current.title}</p>
              <p className="font-mono text-xs text-sr-muted">
                {formatDuration(current.durationSec)}
              </p>
            </div>
            {completedIds.has(current.id) ? (
              <button
                onClick={() => { if (nextLesson) setCurrentId(nextLesson.id); }}
                disabled={!nextLesson}
                className={cn(buttonStyles("gold", "sm"), "min-h-11 shrink-0 px-4")}
              >
                <ChevronLeft size={14} />
                {nextLesson ? "الدرس التالي" : "آخر درس"}
              </button>
            ) : (
              <button
                onClick={markComplete}
                disabled={busy}
                className={cn(buttonStyles("gold", "sm"), "min-h-11 shrink-0 px-4")}
              >
                {busy ? <Loader2 size={14} className="animate-spin" /> : <CircleOkIcon size={14} />}
                إكمال والتالي
              </button>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
