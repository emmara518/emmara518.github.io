"use client";

import { useState } from "react";
import { Loader2, Save, X } from "lucide-react";
import { Button, Input, Select } from "@/components/ui";
import { Field } from "@/components/ui-field";

export type EditableCourse = {
  id: string;
  title: string;
  summary: string | null;
  priceCents: number;
  gradeId: string | null;
  subjectId: string | null;
  status: string;
  requireSequentialProgress: boolean;
};

/**
 * Edit a course after it was created.
 *
 * Title, price, summary, grade and subject were only settable at creation, so a
 * typo in the price or the wrong grade meant building a second course and
 * migrating its lessons and students by hand.
 */
export function CourseEditModal({
  course,
  grades,
  subjects,
  onClose,
  onSaved,
}: {
  course: EditableCourse;
  grades: { id: string; name: string }[];
  subjects: { id: string; name: string }[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [title, setTitle] = useState(course.title);
  const [summary, setSummary] = useState(course.summary ?? "");
  const [price, setPrice] = useState(String(Math.round(course.priceCents / 100)));
  const [gradeId, setGradeId] = useState(course.gradeId ?? grades[0]?.id ?? "");
  const [subjectId, setSubjectId] = useState(course.subjectId ?? subjects[0]?.id ?? "");
  const [status, setStatus] = useState(course.status);
  const [sequential, setSequential] = useState(course.requireSequentialProgress);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const body: Record<string, unknown> = {
        title: title.trim(),
        summary: summary.trim(),
        priceEgp: Number(price),
        status,
        requireSequential: sequential,
      };
      if (gradeId) body.gradeId = gradeId;
      if (subjectId) body.subjectId = subjectId;

      const res = await fetch(`/api/v1/admin/courses/${course.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setError(json?.error?.message ?? "تعذر حفظ التعديلات");
        return;
      }
      onSaved("تم حفظ تعديلات الكورس");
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
      aria-labelledby="course-edit-title"
    >
      <form onSubmit={save} className="max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-[16px] border border-line bg-surface p-6 shadow-lift">
        <div className="flex items-center justify-between gap-4">
          <h2 id="course-edit-title" className="text-[18px] font-bold text-ink">
            تعديل الكورس
          </h2>
          <button type="button" onClick={onClose} aria-label="إغلاق" className="rounded-[12px] p-2 text-muted hover:bg-surface2 hover:text-ink">
            <X size={16} />
          </button>
        </div>

        <Field label="عنوان الكورس">
          <Input required value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label="النبذة">
          <Input value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="سطرين عن الكورس" />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="السعر (جنيه)">
            <Input type="number" dir="ltr" min={0} max={100000} value={price} onChange={(e) => setPrice(e.target.value)} />
          </Field>
          <Field label="الحالة">
            <Select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="draft">مسودة</option>
              <option value="published">منشور</option>
              <option value="archived">مؤرشف</option>
            </Select>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="الصف الدراسي">
            <Select value={gradeId} onChange={(e) => setGradeId(e.target.value)}>
              {grades.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="المادة">
            <Select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <label className="flex items-center gap-2 rounded-[12px] border border-line bg-surface2/40 p-4 text-sm font-semibold text-ink">
          <input type="checkbox" checked={sequential} onChange={(e) => setSequential(e.target.checked)} />
          إلزام ترتيب الدروس
        </label>

        {error ? (
          <p role="alert" className="rounded-[12px] bg-danger/10 px-4 py-4 text-sm font-semibold text-danger">
            {error}
          </p>
        ) : null}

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
