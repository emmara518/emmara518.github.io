"use client";

import type { ReactNode } from "react";
import { CircleCheckBig, CircleX } from "lucide-react";
import { Card } from "./ui";
import { MathText } from "./math-text";
import { cn } from "@/lib/utils";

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
        <p role="status" className="rounded-[6px] bg-[var(--gold-soft)] px-4 py-3 text-sm font-bold text-[var(--gold-ink)]">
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
          <span className="type-stat-display text-3xl">{pct}%</span>
        </div>
        <div>
          <h1 className="type-headline-display">
            {pct >= 85 ? "ممتاز — أداء يليق بمتفوق" : pct >= 60 ? "جيد — وراجع أخطاءك بالأسفل" : "لا بأس — المحاولة تُبنى عليها"}
          </h1>
          <p className="mt-2 text-sr-muted">
            حصلت على <b className="font-mono text-sr-ink">{score}</b> من{" "}
            <b className="font-mono text-sr-ink">{totalMarks}</b> درجة في «{title}»
          </p>
          {note}
        </div>
        {actions ? <div className="flex flex-wrap justify-center gap-3">{actions}</div> : null}
      </Card>

      {results.length > 0 ? (
        <div className="space-y-4">
          <h2 className="type-section-heading">مراجعة الإجابات</h2>
          {results.map((r, i) => (
            <Card key={r.questionId} className="space-y-4 p-6">
              <div className="flex items-start gap-3">
                {r.correct ? (
                  <CircleCheckBig size={19} className="mt-0.5 shrink-0 text-success" />
                ) : (
                  <CircleX size={19} className="mt-0.5 shrink-0 text-danger" />
                )}
                <p className="font-bold leading-7">
                  {i + 1}. <MathText>{r.prompt}</MathText>
                </p>
              </div>
              <ul className="grid gap-2 ps-9 sm:grid-cols-2">
                {r.options.map((opt, oi) => (
                  <li
                    key={oi}
                    className={cn(
                      "rounded-[6px] border px-3.5 py-2.5 text-sm",
                      oi === r.correctIndex
                        ? "border-success/50 bg-success/10 font-bold text-success"
                        : oi === r.chosen
                          ? "border-danger/50 bg-danger/10 text-danger"
                          : "border-[#cbd5e1] text-sr-muted",
                    )}
                  >
                    <MathText>{opt}</MathText>
                  </li>
                ))}
              </ul>
              {r.explanation ? (
                <p className="ps-9 text-xs leading-6 text-sr-muted">
                  <MathText>{r.explanation}</MathText>
                </p>
              ) : null}
            </Card>
          ))}
        </div>
      ) : null}
    </div>
  );
}
