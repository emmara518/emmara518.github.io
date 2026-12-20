"use client";

import { useState } from "react";
import { Loader2, Save, X } from "lucide-react";
import { Button, Input, Select } from "@/components/ui";
import { Field } from "@/components/ui-field";
import { CAIRO_ZONE_LABEL, cairoWallClockToIso, isoToCairoWallClock } from "@/lib/cairo-time";

export type EditableExam = {
  id: string;
  title: string;
  description: string | null;
  type: string;
  durationMin: number;
  maxAttempts: number | null;
  passingScore: number;
  shuffleQuestions: boolean;
  showResultsImmediately: boolean;
  availableFrom: string | Date | null;
  availableUntil: string | Date | null;
  isPublished: boolean;
};

/**
 * Edit an exam after it was created.
 *
 * Before this the only writable fields were title, duration and publish state,
 * so a wrong attempt limit, pass mark or shuffle setting could not be corrected
 * at all — the admin had to build a second exam and lose the attempts on the
 * first. Every field the create form sets is editable here.
 */
export function ExamEditModal({
  exam,
  onClose,
  onSaved,
}: {
  exam: EditableExam;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [title, setTitle] = useState(exam.title);
  const [description, setDescription] = useState(exam.description ?? "");
  const [type, setType] = useState(exam.type);
  const [durationMin, setDurationMin] = useState(String(exam.durationMin));
  const [maxAttempts, setMaxAttempts] = useState(exam.maxAttempts == null ? "" : String(exam.maxAttempts));
  const [passingScore, setPassingScore] = useState(String(exam.passingScore));
  const [shuffle, setShuffle] = useState(exam.shuffleQuestions);
  const [showResults, setShowResults] = useState(exam.showResultsImmediately);
  const [from, setFrom] = useState(isoToCairoWallClock(exam.availableFrom));
  const [until, setUntil] = useState(isoToCairoWallClock(exam.availableUntil));
  /* Publishing was only possible from the create form, so a draft could never
     go live: its questions were added, then there was no way to publish it. */
  const [publish, setPublish] = useState(exam.isPublished);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const body: Record<string, unknown> = {
        title: title.trim(),
        description: description.trim(),
        type,
        durationMin: Number(durationMin),
        maxAttempts: maxAttempts.trim() === "" ? null : Number(maxAttempts),
        passingScore: Number(passingScore),
        shuffleQuestions: shuffle,
        showResultsImmediately: showResults,
        availableFrom: from ? cairoWallClockToIso(from) ?? null : null,
        availableUntil: until ? cairoWallClockToIso(until) ?? null : null,
        isPublished: publish,
      };
      const res = await fetch(`/api/v1/admin/exams/${exam.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setError(json?.error?.message ?? "تعذر حفظ التعديلات");
        return;
      }
      onSaved("تم حفظ تعديلات الامتحان");
      onClose();
    } catch {
      setError("مشكلة في الاتصال — حاول تاني");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="exam-edit-title"
    >
      <form onSubmit={save} className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-[16px] border border-line bg-surface p-6 shadow-lift">
        <div className="flex items-center justify-between gap-4">
          <h2 id="exam-edit-title" className="text-[18px] font-bold text-ink">
            تعديل الامتحان
          </h2>
          <button type="button" onClick={onClose} aria-label="إغلاق" className="rounded-[12px] p-2 text-muted hover:bg-surface2 hover:text-ink">
            <X size={16} />
          </button>
        </div>

        <Field label="عنوان الامتحان">
          <Input required value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label="الوصف (اختياري)">
          <Input value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="نوع الامتحان">
            <Select value={type} onChange={(e) => setType(e.target.value)}>
              <option value="graded">رسمي / مقيّم بدرجات</option>
              <option value="practice">تدريبي / تجريبي</option>
              <option value="quiz">كويز سريع</option>
              <option value="surprise">مفاجئ (pop quiz)</option>
              <option value="final">نهائي</option>
              <option value="diagnostic">تشخيصي</option>
            </Select>
          </Field>
          <Field label="مدة الامتحان (دقيقة)">
            <Input required type="number" dir="ltr" min={5} max={300} value={durationMin} onChange={(e) => setDurationMin(e.target.value)} />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="أقصى محاولات (فاضي = مفتوح)">
            <Input type="number" dir="ltr" min={1} max={20} placeholder="∞" value={maxAttempts} onChange={(e) => setMaxAttempts(e.target.value)} />
          </Field>
          <Field label="نسبة النجاح %">
            <Input type="number" dir="ltr" min={0} max={100} value={passingScore} onChange={(e) => setPassingScore(e.target.value)} />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={`متاح من (${CAIRO_ZONE_LABEL})`}>
            <Input type="datetime-local" dir="ltr" value={from} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field label={`متاح حتى (${CAIRO_ZONE_LABEL})`}>
            <Input type="datetime-local" dir="ltr" value={until} onChange={(e) => setUntil(e.target.value)} />
          </Field>
        </div>

        <div className="space-y-2 rounded-[12px] border border-line bg-surface2/40 p-4">
          <label className="flex items-center gap-2 text-sm font-semibold text-ink">
            <input type="checkbox" checked={shuffle} onChange={(e) => setShuffle(e.target.checked)} />
            ترتيب عشوائي للأسئلة
          </label>
          <label className="flex items-center gap-2 text-sm font-semibold text-ink">
            <input type="checkbox" checked={showResults} onChange={(e) => setShowResults(e.target.checked)} />
            إظهار الإجابات الصحيحة بعد التسليم
          </label>
        </div>

        {error ? (
          <p role="alert" className="rounded-[12px] bg-danger/10 px-4 py-4 text-sm font-semibold text-danger">
            {error}
          </p>
        ) : null}

        <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink">
          <input
            type="checkbox"
            checked={publish}
            onChange={(e) => setPublish(e.target.checked)}
            className="rounded accent-brand"
          />
          نشر الامتحان للطلاب المشتركين (لازم يكون له أسئلة)
        </label>

        <div className="flex flex-col gap-2 sm:flex-row-reverse">
          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} احفظ التعديلات
          </Button>
          <Button type="button" variant="outline" size="lg" className="w-full" onClick={onClose}>
            إلغاء
          </Button>
        </div>
      </form>
    </div>
  );
}
