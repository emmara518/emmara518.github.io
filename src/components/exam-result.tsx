"use client";

import type { ReactNode } from "react";
import { CircleCheckBig, CircleHelp, CircleX } from "lucide-react";
import { Card } from "./ui";
import { MathText } from "./math-text";
import { cn } from "@/lib/utils";
import { marksLabel } from "@/lib/format";

export type ExamResultRow = {
  questionId: string;
  prompt: string;
  options: string[];
  chosen: number | null;
  correctIndex: number;
  correct: boolean;
  explanation: string;
  marks: number;
};

/**
 * One score card + the answer review, shared by the room (right after handing in)
 * and by the page a student lands on once their attempts are used up. Both screens
 * used to exist only inside the room, so an exhausted student got nothing.
 */

/** The seed wrote one filler line into every question's explanation; treat it
 *  (and an empty one) as "no explanation" so the review never shows it. */
const FILLER_EXPLANATION = "الإجابة الصحيحة موضحة في الشرح المرافق للوحدة.";
function hasRealExplanation(text: string | null | undefined): boolean {
  const t = (text ?? "").trim();
  return t.length > 0 && t !== FILLER_EXPLANATION;
}

export function ExamResultView({
  title,
  score,
  totalMarks,
  results,
  autoSubmitted = false,
  note,
  actions,
}: {
  title: string;
  score: number;
  totalMarks: number;
  results: ExamResultRow[];
  autoSubmitted?: boolean;
  note?: ReactNode;
  actions?: ReactNode;
}) {
  const pct = Math.round((score / Math.max(totalMarks, 1)) * 100);
  const C = 2 * Math.PI * 44;

  return (
    <div className="site-ref space-y-8">
      {autoSubmitted ? (
        <p role="status" className="rounded-[6px] bg-[var(--gold-soft)] px-4 py-4 text-sm font-bold text-[var(--gold-ink)]">
          انتهى الوقت واتسلّم الامتحان تلقائيًا.
        </p>
      ) : null}
      <Card className="skin-score flex flex-col items-center gap-5 p-10 text-center">
        <div className="relative grid size-36 place-items-center">
          <svg className="absolute inset-0 -rotate-90" viewBox="0 0 100 100" aria-hidden>
            <circle cx="50" cy="50" r="44" fill="none" stroke="var(--surface-2)" strokeWidth="8" />
            <circle
              cx="50"
              cy="50"
              r="44"
              fill="none"
              stroke={pct >= 60 ? "var(--success)" : "var(--danger)"}
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={C}
              strokeDashoffset={C - (C * pct) / 100}
              className="transition-all duration-1000"
            />
          </svg>
          <span className="type-stat-display text-[24px]">{pct}%</span>
        </div>
        <div>
          <h1 className="type-headline-display">
            {pct >= 85 ? "ممتاز — أداء يليق بمتفوق" : pct >= 60 ? "جيد — وراجع أخطاءك بالأسفل" : "لا بأس — المحاولة تُبنى عليها"}
          </h1>
          <p className="mt-2 text-sr-muted">
            حصلت على <b className="font-mono text-sr-ink">{score}</b> من{" "}
            <b className="font-mono text-sr-ink">{marksLabel(totalMarks)}</b> في «{title}»
          </p>
          {note}
        </div>
        {actions ? <div className="flex flex-wrap justify-center gap-4">{actions}</div> : null}
      </Card>

      {results.length > 0 ? (
        <div className="space-y-4">
          <h2 className="type-section-heading">مراجعة الإجابات</h2>
          {results.map((r, i) => (
            <Card key={r.questionId} className="space-y-4 p-6">
              <div className="flex items-start gap-4">
                {r.chosen === null ? (
                  <CircleHelp size={19} className="mt-0.5 shrink-0 text-muted" />
                ) : r.correct ? (
                  <CircleCheckBig size={19} className="mt-0.5 shrink-0 text-success" />
                ) : (
                  <CircleX size={19} className="mt-0.5 shrink-0 text-danger" />
                )}
                <p className="min-w-0 flex-1 font-bold leading-7">
                  {i + 1}. <MathText>{r.prompt}</MathText>
                </p>
                {/* What the question was worth: "7 من 7" is not a number the
                    student can check without it. */}
                <span className="shrink-0 rounded-full bg-surface2 px-2 py-2 text-xs font-bold tabular-nums text-muted">
                  {marksLabel(r.marks)}
                </span>
                {/* The per-question verdict, so a wrong answer is not a colour the
                    student has to decode from the option list. */}
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2 py-2 text-xs font-bold",
                    r.chosen === null
                      ? "bg-surface2 text-muted"
                      : r.correct
                        ? "bg-success/12 text-success"
                        : "bg-danger/12 text-danger",
                  )}
                >
                  {r.chosen === null ? "مش مجاوب" : r.correct ? "صح" : "غلط"}
                </span>
              </div>
              <ul className="grid gap-2 ps-9 sm:grid-cols-2">
                {r.options.map((opt, oi) => {
                  const isCorrect = oi === r.correctIndex;
                  const isChosen = oi === r.chosen;
                  /* Four states, each with its own shape and label:
                     correct answer (always shown) · the student's wrong pick ·
                     the student's right pick · an untouched option. */
                  return (
                    <li
                      key={oi}
                      className={cn(
                        "flex items-center gap-2 rounded-[6px] border px-4.5 py-2 text-sm",
                        isCorrect
                          ? "border-success/60 bg-success/10 font-bold text-success"
                          : isChosen
                            ? "border-danger/60 bg-danger/10 font-bold text-danger"
                            : "border-line text-muted",
                      )}
                    >
                      {isCorrect ? (
                        <CircleCheckBig size={15} className="shrink-0" />
                      ) : isChosen ? (
                        <CircleX size={15} className="shrink-0" />
                      ) : (
                        <span className="size-3.5 shrink-0 rounded-full border border-current opacity-40" />
                      )}
                      <span className="min-w-0 flex-1">
                        <MathText>{opt}</MathText>
                      </span>
                      {isCorrect ? (
                        <span className="shrink-0 rounded-full bg-[var(--success-solid)] px-2 py-2 text-[11px] font-bold text-white">
                          {isChosen ? "إجابتك — صح" : "الإجابة الصح"}
                        </span>
                      ) : isChosen ? (
                        <span className="shrink-0 rounded-full bg-danger px-2 py-2 text-[11px] font-bold text-white">
                          إجابتك
                        </span>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
              {/* Seeded questions carried one generic sentence as their
                  explanation («الإجابة الصحيحة موضحة في الشرح المرافق
                  للوحدة.») so every question in a review showed the same
                  non-explanation five times over. It says nothing, and it reads
                  as a real explanation. Show the question's own explanation
                  when it has one, and say plainly when it does not. */}
              {hasRealExplanation(r.explanation) ? (
                <p className="ps-9 text-xs leading-6 text-sr-muted">
                  <MathText>{r.explanation}</MathText>
                </p>
              ) : (
                <p className="ps-9 text-xs leading-6 text-sr-muted">مفيش شرح للسؤال ده.</p>
              )}
            </Card>
          ))}
        </div>
      ) : null}
    </div>
  );
}
