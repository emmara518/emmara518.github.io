"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, ChevronDown, ChevronUp, Loader2, Search, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui";
import { Input } from "@/components/ui";
import { marksLabel, questionsLabel } from "@/lib/format";

type Attached = { id: string; questionId: string; sortOrder: number; prompt: string; marks: number };
type Bank = { id: string; prompt: string; subjectName?: string; topic?: string; difficulty?: string; marks?: number };

/**
 * Attach questions from the bank to an exam. Without this an exam could be
 * created and published with no questions at all, and the student would sit in
 * front of an empty paper.
 */
export function ExamQuestionsModal({
  examId,
  examTitle,
  onClose,
}: {
  examId: string;
  examTitle: string;
  onClose: () => void;
}) {
  const [attached, setAttached] = useState<Attached[]>([]);
  const [bank, setBank] = useState<Bank[]>([]);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [a, b] = await Promise.all([
        fetch(`/api/v1/admin/exams/${examId}/questions`).then((r) => r.json()),
        fetch(`/api/v1/admin/questions`).then((r) => r.json()),
      ]);
      if (a?.ok) setAttached(a.data.questions ?? []);
      if (b?.ok) setBank(b.data.questions ?? b.data ?? []);
    } catch {
      setError("مشكلة في الاتصال — جرّب تاني");
    }
  }, [examId]);

  useEffect(() => {
    void load();
  }, [load]);

  const attachedIds = useMemo(() => new Set(attached.map((q) => q.questionId)), [attached]);

  /* Marks typed but not yet saved, keyed by question. The total reads through
     this map so it moves as the teacher types, before the round trip. */
  const [draftMarks, setDraftMarks] = useState<Record<string, string>>({});
  const marksOf = (q: Attached) => {
    const d = draftMarks[q.questionId];
    if (d === undefined) return q.marks ?? 0;
    return d === "" ? 0 : Math.min(1000, Number(d));
  };
  const totalMarks = attached.reduce((s, q) => s + marksOf(q), 0);
  const visible = useMemo(() => {
    const term = query.trim();
    return bank
      .filter((q) => !attachedIds.has(q.id))
      .filter((q) => !term || `${q.prompt} ${q.topic ?? ""} ${q.subjectName ?? ""}`.includes(term))
      .slice(0, 60);
  }, [bank, attachedIds, query]);

  async function attach() {
    if (!picked.size) return;
    setBusy(true);
    setError(null);
    try {
      const r = await fetch(`/api/v1/admin/exams/${examId}/questions`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ questionIds: [...picked] }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) setError(j?.error?.message ?? "مقدرناش نضيف الأسئلة");
      setPicked(new Set());
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function detach(questionId: string) {
    setBusy(true);
    /* Drop it from the list first: the total in the header is derived from this
       array, so it has to fall on the same click, not one round trip later. */
    setAttached((prev) => prev.filter((q) => q.questionId !== questionId));
    try {
      const r = await fetch(`/api/v1/admin/exams/${examId}/questions?questionId=${questionId}`, { method: "DELETE" });
      if (!r.ok) {
        setError("مقدرناش نحذف السؤال — جرّب تاني");
        await load();
        return;
      }
      await load();
    } finally {
      setBusy(false);
    }
  }

  /** Set this question's marks inside this exam, saved on blur. */
  async function commitMarks(questionId: string, current: number): Promise<boolean> {
    const typed = draftMarks[questionId];
    if (typed === undefined) return true;
    const next = typed === "" ? 0 : Math.min(1000, Number(typed));
    setDraftMarks((d) => {
      const copy = { ...d };
      delete copy[questionId];
      return copy;
    });
    if (next === current) return true;
    setBusy(true);
    try {
      const r = await fetch(`/api/v1/admin/exams/${examId}/questions`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ questionId, marks: next }),
      });
      if (!r.ok) {
        setError("مقدرناش نحفظ الدرجة — جرّب تاني");
        await load();
        return false;
      }
      setAttached((prev) => prev.map((q) => (q.questionId === questionId ? { ...q, marks: next } : q)));
      return true;
    } catch {
      setError("مشكلة في الاتصال — الدرجة ماتحفظتش");
      await load();
      return false;
    } finally {
      setBusy(false);
    }
  }

  /** Save every typed-but-unsaved mark, then close. A failed save keeps the
      dialog open with the reason: a close that drops a number in silence is
      the same broken promise as a dead button. */
  async function requestClose() {
    const pending = Object.keys(draftMarks);
    if (pending.length === 0) {
      onClose();
      return;
    }
    setBusy(true);
    let ok = true;
    for (const questionId of pending) {
      const current = attached.find((q) => q.questionId === questionId)?.marks ?? 0;
      const saved = await commitMarks(questionId, current);
      if (!saved) {
        ok = false;
        break;
      }
    }
    setBusy(false);
    if (ok) {
      onClose();
    } else {
      setError("فيه درجة مش اتحفظت — النافذة فضلت مفتوحة، جرّب الإغلاق تاني.");
    }
  }

  /** Move one question up or down and persist the whole order. */
  async function move(index: number, delta: number) {
    const next = [...attached];
    const to = index + delta;
    if (to < 0 || to >= next.length) return;
    [next[index], next[to]] = [next[to], next[index]];
    setAttached(next);
    setBusy(true);
    try {
      const r = await fetch(`/api/v1/admin/exams/${examId}/questions`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ questionIds: next.map((q) => q.questionId) }),
      });
      if (!r.ok) {
        setError("مقدرناش نحفظ الترتيب — جرّب تاني");
        await load();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`أسئلة ${examTitle}`}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          void requestClose();
        }
      }}
    >
      <div className="my-2 flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-[16px] border border-line bg-surface">
        <div className="sticky top-0 z-10 flex shrink-0 items-center justify-between gap-4 border-b border-line bg-surface px-4 py-4">
          <div className="min-w-0">
            <p className="truncate text-[18px] font-bold text-ink">أسئلة: {examTitle}</p>
            <p className="text-xs text-muted">
              {questionsLabel(attached.length)} · إجمالي {marksLabel(totalMarks)}
            </p>
          </div>
          <button type="button" onClick={() => void requestClose()} aria-label="إغلاق" className="rounded-[12px] p-2 text-muted hover:bg-surface2 hover:text-ink">
            <X size={16} />
          </button>
        </div>

        {error ? <p className="border-b border-line bg-danger/10 px-4 py-2 text-xs font-bold text-danger">{error}</p> : null}

        <div className="grid min-h-0 flex-1 grid-cols-1 gap-0 overflow-hidden md:grid-cols-2">
          <div className="flex min-h-0 flex-col overflow-hidden border-b border-line md:border-b-0 md:border-l">
            <p className="px-4 pt-3 text-xs font-bold text-muted">الأسئلة المضافة</p>
            <ul className="min-h-0 flex-1 space-y-1.5 overflow-y-auto p-4">
              {attached.length === 0 ? (
                <li className="rounded-[12px] border border-dashed border-line p-4 text-center text-xs text-muted">
                  مفيش أسئلة على الامتحان — ضيف من البنك على الشمال.
                </li>
              ) : null}
              {attached.map((q, i) => (
                <li key={q.id} className="flex items-start gap-2 rounded-[12px] border border-line bg-surface2/50 p-2.5">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-[12px] bg-surface text-[11px] font-bold tabular-nums text-muted">
                    {i + 1}
                  </span>
                  <p className="min-w-0 flex-1 text-xs leading-6 text-ink">{q.prompt}</p>
                  <span className="flex shrink-0 items-center gap-2">
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={1000}
                      value={draftMarks[q.questionId] ?? String(q.marks ?? 0)}
                      disabled={busy}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/[^\d]/g, "").slice(0, 4);
                        setDraftMarks((d) => ({ ...d, [q.questionId]: digits }));
                      }}
                      onBlur={() => void commitMarks(q.questionId, q.marks ?? 0)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") e.currentTarget.blur();
                      }}
                      aria-label={`درجة السؤال ${i + 1}`}
                      className="h-8 w-12 rounded-[12px] border border-line bg-surface px-2 text-center text-[11px] font-bold tabular-nums text-ink disabled:opacity-50"
                    />
                    <span className="text-[11px] text-muted">د</span>
                  </span>
                  {/* Side by side, 32px each: stacked 17px arrows were a
                      mis-tap waiting to happen on a 390 phone. */}
                  <span className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      disabled={busy || i === 0}
                      onClick={() => void move(i, -1)}
                      aria-label={`حرّك السؤال ${i + 1} لأعلى`}
                      title="لأعلى"
                      className="grid size-8 touch-manipulation place-items-center rounded-[12px] text-muted transition-colors hover:bg-surface2 hover:text-ink disabled:opacity-25"
                    >
                      <ChevronUp size={14} />
                    </button>
                    <button
                      type="button"
                      disabled={busy || i === attached.length - 1}
                      onClick={() => void move(i, 1)}
                      aria-label={`حرّك السؤال ${i + 1} لأسفل`}
                      title="لأسفل"
                      className="grid size-8 touch-manipulation place-items-center rounded-[12px] text-muted transition-colors hover:bg-surface2 hover:text-ink disabled:opacity-25"
                    >
                      <ChevronDown size={14} />
                    </button>
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void detach(q.questionId)}
                    aria-label={`إزالة السؤال ${i + 1}`}
                    className="shrink-0 rounded-[12px] p-2 text-muted hover:bg-danger/10 hover:text-danger disabled:opacity-40"
                  >
                    <Trash2 size={13} />
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex min-h-0 flex-col overflow-hidden">
            <div className="space-y-2 px-4 pt-3">
              <div className="relative">
                <Search size={13} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-muted" />
                <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ابحث في بنك الأسئلة" className="h-9 pr-8 text-xs" />
              </div>
              <Button onClick={() => void attach()} disabled={busy || picked.size === 0} variant="primary" size="sm" className="w-full">
                {busy ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                إضافة المحدد ({picked.size})
              </Button>
            </div>
            <ul className="min-h-0 flex-1 space-y-1.5 overflow-y-auto p-4">
              {visible.length === 0 ? <li className="p-4 text-center text-xs text-muted">مفيش أسئلة متاحة بالبحث ده.</li> : null}
              {visible.map((q) => (
                <li key={q.id}>
                  <label className="flex cursor-pointer items-start gap-2 rounded-[12px] border border-line p-2.5 hover:border-brand/40">
                    <input
                      type="checkbox"
                      checked={picked.has(q.id)}
                      onChange={(e) => {
                        const next = new Set(picked);
                        if (e.target.checked) next.add(q.id);
                        else next.delete(q.id);
                        setPicked(next);
                      }}
                      className="mt-1 size-4 shrink-0 accent-[var(--brand)]"
                    />
                    <span className="min-w-0">
                      <span className="block text-xs leading-6 text-ink">{q.prompt}</span>
                      <span className="block text-[11px] text-muted">
                        {[q.subjectName, q.topic, q.difficulty].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
