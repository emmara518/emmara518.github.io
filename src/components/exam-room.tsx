"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Award, Clock, LoaderCircle as Loader2, RotateCcw, ShieldCheck } from "lucide-react";
import { Badge, Button, Card, buttonStyles } from "./ui";
import { MathText } from "./math-text";
import { ExamResultView, type ExamResultRow } from "./exam-result";
import { cn } from "@/lib/utils";
import { marksLabel, questionsLabel } from "@/lib/format";

export type ExamRoomData = {
  exam: {
    id: string;
    title: string;
    type: string;
    durationMin: number;
    courseTitle: string;
    courseSlug: string;
    totalMarks: number;
    maxAttempts?: number | null;
  };
  questions: {
    id: string;
    prompt: string;
    options: string[];
    marks: number;
    kind: string;
    topic: string;
  }[];
  attemptsCount: number;
  bestScore: number | null;
  /** The attempt in progress, with the deadline the server enforces. */
  openAttempt?: { id: string; startedAt: string; deadline: string } | null;
};

type ResultData = {
  score: number;
  totalMarks: number;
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
};

type Phase = "intro" | "running" | "submitting" | "result";

const draftKey = (examId: string, attemptId: string) => `dros:exam:${examId}:${attemptId}`;

export function ExamRoom({ room }: { room: ExamRoomData }) {
  const [phase, setPhase] = useState<Phase>(room.openAttempt ? "running" : "intro");
  const [attemptId, setAttemptId] = useState<string | null>(room.openAttempt?.id ?? null);
  const [deadline, setDeadline] = useState<string | null>(room.openAttempt?.deadline ?? null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [secondsLeft, setSecondsLeft] = useState(room.exam.durationMin * 60);
  const [result, setResult] = useState<ResultData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [autoSubmitted, setAutoSubmitted] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const submittedRef = useRef(false);
  const answersRef = useRef<Record<string, number>>({});

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  /* Restore the draft: the answers used to live only in React state, so a reload
     wiped them. localStorage is the first layer; the server copy is the second. */
  useEffect(() => {
    if (!attemptId) return;
    try {
      const raw = window.localStorage.getItem(draftKey(room.exam.id, attemptId));
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, number>;
        if (parsed && typeof parsed === "object") setAnswers(parsed);
      }
    } catch {
      /* ignore a corrupt draft */
    }
  }, [attemptId, room.exam.id]);

  /* The countdown is derived from the server deadline, not from a local counter:
     reloading used to reset the clock to the full duration. */
  useEffect(() => {
    if (phase !== "running" || !deadline) return;
    const tick = () => {
      const left = Math.max(0, Math.round((new Date(deadline).getTime() - Date.now()) / 1000));
      setSecondsLeft(left);
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [phase, deadline]);

  const start = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch(`/api/v1/exams/${room.exam.id}/attempts/start`, { method: "POST" });
      const json = await res.json();
      if (!json.ok) {
        setError(json.error?.message ?? "تعذر بدء الامتحان");
        return;
      }
      setAttemptId(json.data.attempt.id);
      setDeadline(json.data.attempt.deadline);
      setPhase("running");
    } catch {
      setError("مشكلة في الاتصال — حاول مرة أخرى");
    }
  }, [room.exam.id]);

  /* Sync the draft to the server, debounced, and keep the local copy current. */
  useEffect(() => {
    if (!attemptId || phase !== "running") return;
    try {
      window.localStorage.setItem(draftKey(room.exam.id, attemptId), JSON.stringify(answers));
    } catch {
      /* private mode */
    }
    if (Object.keys(answers).length === 0) return;
    const handle = window.setTimeout(async () => {
      setSaveState("saving");
      try {
        const res = await fetch(`/api/v1/exams/${room.exam.id}/attempts/${attemptId}/answers`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            answers: room.questions.map((q) => ({ questionId: q.id, choiceIndex: answers[q.id] ?? null })),
          }),
        });
        setSaveState(res.ok ? "saved" : "idle");
      } catch {
        setSaveState("idle");
      }
    }, 800);
    return () => window.clearTimeout(handle);
  }, [answers, attemptId, phase, room.exam.id, room.questions]);

  const submit = useCallback(
    async (current: Record<string, number>, auto = false) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      setPhase("submitting");
      setConfirmOpen(false);
      try {
        const res = await fetch(`/api/v1/exams/${room.exam.id}/attempts`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            attemptId: attemptId ?? undefined,
            answers: room.questions.map((q) => ({
              questionId: q.id,
              choiceIndex: current[q.id] ?? null,
            })),
          }),
        });
        const json = await res.json();
        if (!json.ok) {
          setError(json.error?.message ?? "تعذر تسليم الاختبار");
          submittedRef.current = false;
          setPhase("running");
          return;
        }
        setResult(json.data);
        setAutoSubmitted(auto);
        setPhase("result");
        if (attemptId) {
          try {
            window.localStorage.removeItem(draftKey(room.exam.id, attemptId));
          } catch {
            /* ignore */
          }
        }
        window.scrollTo({ top: 0, behavior: "smooth" });
      } catch {
        setError("مشكلة في الاتصال — حاول مجددًا");
        submittedRef.current = false;
        setPhase("running");
      }
    },
    [attemptId, room.exam.id, room.questions],
  );

  /* Time is up: the server refuses anything past the deadline, so hand in. */
  useEffect(() => {
    if (phase !== "running") return;
    if (secondsLeft > 0) return;
    void submit(answersRef.current, true);
  }, [secondsLeft, phase, submit]);

  const answeredCount = Object.keys(answers).length;
  const unanswered = room.questions.length - answeredCount;
  const mm = Math.floor(secondsLeft / 60);
  const ss = secondsLeft % 60;
  const urgent = secondsLeft < 60;

  const pct = useMemo(
    () => (result ? Math.round((result.score / Math.max(result.totalMarks, 1)) * 100) : 0),
    [result],
  );

  /* ── result view ── */
  if (phase === "result" && result) {
    return (
      <ExamResultView
        title={room.exam.title}
        score={result.score}
        totalMarks={result.totalMarks}
        results={result.results as ExamResultRow[]}
        autoSubmitted={autoSubmitted}
        actions={
          <>
            <Link href="/dashboard/exams" className={buttonStyles("primary", "md")}>
              <Award size={16} /> العودة للاختبارات
            </Link>
            <Link href="/dashboard" className={buttonStyles("outline", "md")}>
              لوحة الطالب
            </Link>
          </>
        }
      />
    );
  }

  /* ── intro view: nothing starts until the student presses ابدأ ── */
  if (phase === "intro") {
    const remaining =
      room.exam.maxAttempts != null ? Math.max(0, room.exam.maxAttempts - room.attemptsCount) : null;
    return (
      <div className="site-ref mx-auto max-w-xl space-y-5">
        <Card className="space-y-5 p-6">
          <h1 className="type-headline-display">{room.exam.title}</h1>
          <dl className="space-y-2 rounded-[6px] bg-sr-surface2 p-4 text-sm">
            <div className="flex items-center justify-between">
              <dt className="text-sr-muted">عدد الأسئلة</dt>
              <dd className="font-mono tnum">{room.questions.length}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-sr-muted">الدرجة الكلية</dt>
              <dd className="font-mono tnum">{room.exam.totalMarks}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-sr-muted">المدة</dt>
              <dd className="font-mono tnum">{room.exam.durationMin} دقيقة</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-sr-muted">المحاولات</dt>
              <dd className="font-mono tnum">
                {remaining == null ? "غير محدودة" : `باقي ${remaining} من ${room.exam.maxAttempts}`}
              </dd>
            </div>
          </dl>
          <p className="text-sm leading-7 text-sr-muted">
            العدّاد بيبدأ لما تضغط «ابدأ». الوقت بيتحسب على السيرفر، فقفل الصفحة أو الريفريش مش بيجدد الوقت —
            ولو خرجت وعدت، بترجع لنفس المحاولة وإجاباتك اللي اتسجلت.
          </p>
          {error ? (
            <p className="rounded-[6px] bg-danger/10 px-4 py-3 text-sm font-semibold text-danger">{error}</p>
          ) : null}
          <Button size="lg" className="w-full" onClick={() => void start()}>
            <ShieldCheck size={17} /> ابدأ الامتحان
          </Button>
        </Card>
      </div>
    );
  }

  /* ── running view ── */
  return (
    <div className="space-y-6">
      <Card className="skin-exam-bar sticky top-[52px] z-30 flex items-center justify-between gap-2 p-3 sm:gap-3 sm:p-4">
        <div className="min-w-0 space-y-0.5">
          <h1 className="truncate text-sm font-black text-sr-ink sm:type-headline-display">{room.exam.title}</h1>
          <p className="hidden truncate font-mono text-xs text-sr-muted sm:block">
            {room.exam.courseTitle} · {questionsLabel(room.questions.length)} · {marksLabel(room.exam.totalMarks)}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <Badge
            tone={urgent ? "danger" : "brand"}
            className="skin-timer font-mono text-sm"
            data-urgent={urgent ? "true" : "false"}
            aria-label="الوقت المتبقي"
          >
            <Clock size={13} aria-hidden />
            {String(mm).padStart(2, "0")}:{String(ss).padStart(2, "0")}
          </Badge>
          <span className="font-mono text-xs text-sr-muted">
            {answeredCount}/{room.questions.length} مُجاب
          </span>
          <span className="text-xs text-sr-muted" aria-live="polite">
            {saveState === "saving" ? "جارٍ الحفظ…" : saveState === "saved" ? "محفوظ" : ""}
          </span>
        </div>
      </Card>

      {error ? (
        <p className="rounded-[6px] bg-danger/10 px-4 py-3 text-sm font-semibold text-danger">{error}</p>
      ) : null}

      {room.questions.length === 0 ? (
        <div className="space-y-4 rounded-[6px] border border-[#cbd5e1] bg-sr-card p-6 text-center">
          <p className="type-card-heading text-sr-ink">الامتحان لسه من غير أسئلة</p>
          <p className="text-sm leading-7 text-sr-muted">
            المستر لسه مضافش أسئلة للامتحان. محتاجتش تقلق — محاولتك مش بتتحسب، وارجع للكورس عادي.
          </p>
          <a href="/dashboard/exams" className="inline-flex h-11 items-center rounded-[6px] border border-[#cbd5e1] px-5 text-sm font-bold text-sr-ink">
            رجوع للامتحانات
          </a>
        </div>
      ) : null}

      {room.questions.map((q, i) => (
        <Card key={q.id} className="space-y-4 p-6">
          <div className="flex items-start justify-between gap-3">
            <p className="font-bold leading-7">
              <span className="font-mono text-sr-primary">{String(i + 1).padStart(2, "0")} · </span>
              <MathText>{q.prompt}</MathText>
            </p>
            <Badge tone="outline" className="shrink-0 font-mono">
              {marksLabel(q.marks)}
            </Badge>
          </div>
          <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label={`سؤال ${i + 1}`}>
            {q.options.map((opt, oi) => {
              const selected = answers[q.id] === oi;
              return (
                <button
                  key={oi}
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: oi }))}
                  className={cn(
                    "skin-option flex min-h-13 items-center gap-3 rounded-[6px] border px-4 py-3 text-start text-sm transition-all",
                    selected
                      ? "border-sr-primary bg-[var(--brand-soft)] font-bold text-sr-primary"
                      : "border-line-strong bg-surface text-sr-ink hover:border-sr-primary/40 hover:bg-surface2/50",
                  )}
                >
                  {/* The option used to be a bare text box: nothing said it could be
                      pressed and nothing marked the chosen one. A radio dot plus the
                      surface contrast gives both states a shape at 390px. */}
                  <span
                    aria-hidden
                    className={cn(
                      "grid size-5 shrink-0 place-items-center rounded-full border-2 transition-colors",
                      selected ? "border-brand bg-brand" : "border-line-strong bg-surface",
                    )}
                  >
                    {selected ? <span className="block size-2 rounded-full bg-white" /> : null}
                  </span>
                  <MathText>{opt}</MathText>
                </button>
              );
            })}
          </div>
        </Card>
      ))}

      <div className="flex justify-center pb-8">
        <Button
          size="lg"
          disabled={phase === "submitting" || (answeredCount === 0 && room.questions.length > 0)}
          onClick={() => setConfirmOpen(true)}
        >
          {phase === "submitting" ? <Loader2 size={17} className="animate-spin" /> : <Award size={17} />}
          {phase === "submitting" ? "جارٍ التصحيح…" : "تسليم الاختبار وتصحيحه فورًا"}
        </Button>
      </div>

      {confirmOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="submit-confirm-title"
        >
          <div className="w-full max-w-md space-y-4 rounded-[6px] border border-[#cbd5e1] bg-sr-card p-5 shadow-lift">
            <h2 id="submit-confirm-title" className="text-base font-black text-sr-ink">
              تسليم الامتحان؟
            </h2>
            <p className="text-sm leading-7 text-sr-muted">
              جاوبت <b className="font-mono text-sr-ink">{answeredCount}</b> من{" "}
              <b className="font-mono text-sr-ink">{room.questions.length}</b>
              {unanswered > 0 ? (
                <>
                  {" "}
                  — باقي <b className="font-mono text-danger">{unanswered}</b> سؤال فاضي.
                </>
              ) : (
                " — كل الأسئلة متجاوبة."
              )}{" "}
              بعد التسليم مش هتقدر تعدّل.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row-reverse">
              <Button size="lg" className="w-full" onClick={() => void submit(answers)}>
                تأكيد التسليم
              </Button>
              <Button type="button" variant="outline" size="lg" className="w-full" onClick={() => setConfirmOpen(false)}>
                رجوع للأسئلة
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
