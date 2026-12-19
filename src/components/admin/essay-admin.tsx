"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge, Button, Card } from "@/components/ui";
import { SectionHeader } from "@/components/admin/primitives";
import { formatDate } from "@/lib/format";
import { MobileList, MobileRow } from "@/components/admin/mobile-list";
import { cn } from "@/lib/utils";
import { ClipboardCheck, CalendarClock, Lock, LogOut } from "lucide-react";

/* Essay schedule + review, prepaid lectures, session revocation. */

type Question = { id: string; prompt: string; maxScore: number; reviewDueAt: string | null; isActive: boolean; reviewsCount: number; gradedCount: number };
type Review = { id: string; questionPrompt: string; studentName: string; studentEmail: string; reviewerName: string | null; decision: string; score: number | null; reviewedAt: string };
type Lesson = { id: string; title: string; courseTitle: string; isPrepaid?: boolean; prepaidPriceCents?: number };
type SessionRow = { id: string; userName: string; userEmail: string; createdAt: string; expiresAt: string; revokedAt: string | null };
type Student = { id: string; name: string };

const th = "whitespace-nowrap px-3 py-3 text-right text-xs font-bold text-muted";
const td = "px-3 py-3 align-middle text-sm text-ink";
const field = "w-full border-0 border-b border-line bg-transparent px-0 py-2 text-sm text-ink outline-none focus:border-brand";
const lbl = "text-xs font-bold text-muted";
const DECISION: Record<string, { label: string; tone: "success" | "danger" | "gold" | "muted" }> = {
  approved: { label: "مقبول", tone: "success" },
  rejected: { label: "مرفوض", tone: "danger" },
  needs_revision: { label: "يحتاج تعديل", tone: "gold" },
  pending: { label: "قيد المراجعة", tone: "muted" },
};

export function EssayScheduleScreen() {
  const [rows, setRows] = useState<Question[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [form, setForm] = useState({ prompt: "", maxScore: "10", due: "" });

  const load = useCallback(async () => {
    const json = await fetch("/api/v1/admin/essay-questions").then((r) => r.json());
    setRows((json?.data?.questions ?? []) as Question[]);
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setNote(null);
    const res = await fetch("/api/v1/admin/essay-questions", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ prompt: form.prompt, maxScore: Number(form.maxScore) || 10, reviewDueAt: form.due ? new Date(form.due).toISOString() : null }),
    });
    const json = await res.json();
    setNote(res.ok ? "تمت إضافة السؤال" : (json?.error?.message ?? "تعذر الحفظ"));
    if (res.ok) { setForm({ prompt: "", maxScore: "10", due: "" }); await load(); }
  }

  return (
    <div className="space-y-4">
      <Card className="space-y-4 p-6">
        <SectionHeader icon={CalendarClock} title="مواعيد تصحيح المقالي" hint="كل سؤال مقالي بدرجته وموعد تصحيحه" />
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block space-y-1 lg:col-span-2">
            <span className={lbl}>نص السؤال</span>
            <input value={form.prompt} onChange={(e) => setForm({ ...form, prompt: e.target.value })} required minLength={5} placeholder="اشرح مع البرهان…" className={field} />
          </label>
          <label className="block space-y-1">
            <span className={lbl}>درجة السؤال</span>
            <input value={form.maxScore} onChange={(e) => setForm({ ...form, maxScore: e.target.value })} type="number" min="1" max="100" className={field} />
          </label>
          <label className="block space-y-1">
            <span className={lbl}>موعد التصحيح</span>
            <input value={form.due} onChange={(e) => setForm({ ...form, due: e.target.value })} type="datetime-local" className={field} />
          </label>
          <div className="flex items-center gap-3 sm:col-span-2 lg:col-span-4">
            <Button type="submit">إضافة السؤال</Button>
            {note && <span className="text-xs font-semibold text-muted">{note}</span>}
          </div>
        </form>
      </Card>

      <Card className="space-y-4 p-6">
        <SectionHeader icon={CalendarClock} title="المواعيد" count={rows.length} hint="عدد المراجعات والمسلَّمة ظاهر لكل سؤال" />
        {rows.length === 0 ? (
          <p className="py-10 text-center text-base text-muted">لا توجد أسئلة مقالية بعد.</p>
        ) : (
          <>
          <MobileList
            items={rows}
            render={(q) => (
              <MobileRow
                key={q.id}
                title={q.prompt}
                badge={<Badge tone={q.isActive ? "success" : "muted"}>{q.isActive ? "مفعّل" : "معطّل"}</Badge>}
                meta={[
                  { label: "الدرجة", value: q.maxScore },
                  { label: "موعد التصحيح", value: q.reviewDueAt ? formatDate(q.reviewDueAt) : "غير محدد" },
                  { label: "المراجعات", value: `${q.gradedCount} / ${q.reviewsCount}` },
                ]}
              />
            )}
          />
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[34rem] border-collapse text-sm">
              <thead>
                <tr className="border-b border-line">
                  <th className={th}>السؤال</th><th className={th}>الدرجة</th><th className={th}>موعد التصحيح</th><th className={th}>المراجعات</th><th className={th}>الحالة</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((q) => (
                  <tr key={q.id} className="border-b border-line/60">
                    <td className={cn(td, "max-w-[22rem]")}>{q.prompt}</td>
                    <td className={cn(td, "tabular-nums")}>{q.maxScore}</td>
                    <td className={cn(td, "tabular-nums text-muted")} dir="ltr">{q.reviewDueAt ? formatDate(q.reviewDueAt) : "غير محدد"}</td>
                    <td className={cn(td, "tabular-nums")}>{q.gradedCount} / {q.reviewsCount}</td>
                    <td className={td}><Badge tone={q.isActive ? "success" : "muted"}>{q.isActive ? "مفعّل" : "معطّل"}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </Card>
    </div>
  );
}

export function EssayReviewScreen() {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [form, setForm] = useState({ questionId: "", studentId: "", decision: "approved", score: "", note: "" });

  const load = useCallback(async () => {
    const [q, r, u] = await Promise.all([
      fetch("/api/v1/admin/essay-questions").then((x) => x.json()),
      fetch("/api/v1/admin/essay-reviews").then((x) => x.json()),
      fetch("/api/v1/admin/users").then((x) => x.json()),
    ]);
    setQuestions((q?.data?.questions ?? []) as Question[]);
    setReviews((r?.data?.reviews ?? []) as Review[]);
    const list = (u?.data?.users ?? []) as { id: string; name: string; role?: string }[];
    setStudents(list.filter((x) => !x.role || x.role === "student").map((x) => ({ id: x.id, name: x.name })));
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setNote(null);
    const res = await fetch("/api/v1/admin/essay-reviews", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ questionId: form.questionId, studentId: form.studentId, decision: form.decision, score: form.score === "" ? null : Number(form.score), note: form.note }),
    });
    const json = await res.json();
    setNote(res.ok ? "تم تسجيل المراجعة" : (json?.error?.message ?? "تعذر الحفظ"));
    if (res.ok) { setForm({ ...form, score: "", note: "" }); await load(); }
  }

  return (
    <div className="space-y-4">
      <Card className="space-y-4 p-6">
        <SectionHeader icon={ClipboardCheck} title="مراجعة الاسئلة المقالي" hint="سجّل قرار المصحح ودرجته لكل طالب — الدرجة محدودة بدرجة السؤال" />
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <label className="block space-y-1 lg:col-span-2">
            <span className={lbl}>السؤال</span>
            <select value={form.questionId} onChange={(e) => setForm({ ...form, questionId: e.target.value })} required className={field}>
              <option value="">اختار السؤال</option>
              {questions.map((q) => (<option key={q.id} value={q.id}>{q.prompt.slice(0, 50)}</option>))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className={lbl}>الطالب</span>
            <select value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })} required className={field}>
              <option value="">اختار الطالب</option>
              {students.map((s) => (<option key={s.id} value={s.id}>{s.name}</option>))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className={lbl}>القرار</span>
            <select value={form.decision} onChange={(e) => setForm({ ...form, decision: e.target.value })} className={field}>
              <option value="approved">مقبول</option>
              <option value="needs_revision">يحتاج تعديل</option>
              <option value="rejected">مرفوض</option>
              <option value="pending">قيد المراجعة</option>
            </select>
          </label>
          <label className="block space-y-1">
            <span className={lbl}>الدرجة</span>
            <input value={form.score} onChange={(e) => setForm({ ...form, score: e.target.value })} type="number" min="0" className={field} />
          </label>
          <label className="block space-y-1 sm:col-span-2 lg:col-span-4">
            <span className={lbl}>ملاحظة المصحح</span>
            <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} className={field} />
          </label>
          <div className="flex items-end"><Button type="submit" className="w-full">تسجيل</Button></div>
          {note && <p className="rounded-xl bg-surface2 px-3 py-2 text-xs font-semibold text-muted sm:col-span-2 lg:col-span-5">{note}</p>}
        </form>
      </Card>

      <Card className="space-y-4 p-6">
        <SectionHeader icon={ClipboardCheck} title="المراجعات المسجلة" count={reviews.length} hint="كل مراجعة باسم المصحح ووقتها" />
        {reviews.length === 0 ? (
          <p className="py-10 text-center text-base text-muted">لا توجد مراجعات بعد.</p>
        ) : (
          <>
          <MobileList
            items={reviews}
            render={(r) => (
              <MobileRow
                key={r.id}
                title={r.questionPrompt}
                badge={<Badge tone={DECISION[r.decision]?.tone ?? "muted"}>{DECISION[r.decision]?.label ?? r.decision}</Badge>}
                meta={[
                  { label: "الطالب", value: r.studentName },
                  { label: "المصحح", value: r.reviewerName ?? "—" },
                  { label: "الدرجة", value: r.score ?? "—" },
                  { label: "الوقت", value: formatDate(r.reviewedAt) },
                ]}
              />
            )}
          />
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[34rem] border-collapse text-sm">
              <thead>
                <tr className="border-b border-line">
                  <th className={th}>السؤال</th><th className={th}>الطالب</th><th className={th}>المصحح</th><th className={th}>القرار</th><th className={th}>الدرجة</th><th className={th}>الوقت</th>
                </tr>
              </thead>
              <tbody>
                {reviews.map((r) => (
                  <tr key={r.id} className="border-b border-line/60">
                    <td className={cn(td, "max-w-[18rem]")}>{r.questionPrompt}</td>
                    <td className={td}><p className="font-semibold">{r.studentName}</p><span className="text-xs text-muted" dir="ltr">{r.studentEmail}</span></td>
                    <td className={cn(td, "text-muted")}>{r.reviewerName ?? "—"}</td>
                    <td className={td}><Badge tone={DECISION[r.decision]?.tone ?? "muted"}>{DECISION[r.decision]?.label ?? r.decision}</Badge></td>
                    <td className={cn(td, "tabular-nums")}>{r.score ?? "—"}</td>
                    <td className={cn(td, "tabular-nums text-muted")} dir="ltr">{formatDate(r.reviewedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </Card>
    </div>
  );
}

export function PrepaidLessonsScreen() {
  const [rows, setRows] = useState<Lesson[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [prices, setPrices] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const json = await fetch("/api/v1/admin/lessons").then((r) => r.json());
    setRows((json?.data?.lessons ?? []) as Lesson[]);
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function save(l: Lesson, isPrepaid: boolean) {
    const price = prices[l.id] ?? (l.prepaidPriceCents ? String(l.prepaidPriceCents / 100) : "0");
    const res = await fetch(`/api/v1/admin/lessons/${l.id}/prepaid`, {
      method: "PATCH", headers: { "content-type": "application/json" },
      body: JSON.stringify({ isPrepaid, prepaidPriceCents: Math.round(Number(price) * 100) || 0 }),
    });
    setNote(res.ok ? `${isPrepaid ? "تفعيل" : "إلغاء"} الدفع المسبق لـ«${l.title}»` : "تعذر حفظ إعداد الدفع المسبق");
    await load();
  }

  return (
    <Card className="space-y-4 p-6">
      <SectionHeader icon={Lock} title="تعديل المحاضرات مسبقة الدفع" count={rows.length} hint="المحاضرة مسبقة الدفع الطالب بيدفع تمنها لوحده بدل اشتراك الكورس كله" />
      {note && <p className="rounded-xl bg-surface2 px-3 py-2 text-xs font-semibold text-muted">{note}</p>}
      {rows.length === 0 ? (
        <p className="py-10 text-center text-base text-muted">لا توجد محاضرات.</p>
      ) : (
        <>
        <MobileList
          items={rows}
          render={(l) => (
            <MobileRow
              key={l.id}
              title={l.title}
              badge={<Badge tone={l.isPrepaid ? "success" : "muted"}>{l.isPrepaid ? "مسبقة الدفع" : "ضمن الاشتراك"}</Badge>}
              meta={[
                { label: "الكورس", value: l.courseTitle },
                { label: "السعر", value: l.isPrepaid ? `${((l.prepaidPriceCents ?? 0) / 100).toFixed(0)} ج.م` : "—" },
              ]}
              actions={
                <>
                  <input
                    type="number" min="0" aria-label={`سعر ${l.title}`}
                    value={prices[l.id] ?? (l.prepaidPriceCents ? String(l.prepaidPriceCents / 100) : "")}
                    onChange={(e) => setPrices({ ...prices, [l.id]: e.target.value })}
                    placeholder="السعر"
                    className="h-9 w-20 rounded-xl border border-line bg-surface px-2 text-sm tabular-nums text-ink"
                  />
                  <Button type="button" variant="outline" size="sm" className="h-9 text-xs" onClick={() => void save(l, true)}>تفعيل</Button>
                  <Button type="button" variant="outline" size="sm" className="h-9 text-xs" onClick={() => void save(l, false)}>إلغاء</Button>
                </>
              }
            />
          )}
        />
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[30rem] border-collapse text-sm">
            <thead>
              <tr className="border-b border-line">
                <th className={th}>المحاضرة</th><th className={th}>الكورس</th><th className={th}>الحالة</th><th className={th}>السعر (ج.م)</th><th className={th}>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((l) => (
                <tr key={l.id} className="border-b border-line/60">
                  <td className={cn(td, "font-semibold")}>{l.title}</td>
                  <td className={cn(td, "text-muted")}>{l.courseTitle}</td>
                  <td className={td}><Badge tone={l.isPrepaid ? "success" : "muted"}>{l.isPrepaid ? "مسبقة الدفع" : "ضمن الاشتراك"}</Badge></td>
                  <td className={cn(td, "tabular-nums")}>{l.isPrepaid ? ((l.prepaidPriceCents ?? 0) / 100).toFixed(0) : "—"}</td>
                  <td className={td}>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number" min="0" aria-label={`سعر ${l.title}`}
                        value={prices[l.id] ?? (l.prepaidPriceCents ? String(l.prepaidPriceCents / 100) : "")}
                        onChange={(e) => setPrices({ ...prices, [l.id]: e.target.value })}
                        className="w-16 border-0 border-b border-line bg-transparent px-0 py-1 text-sm tabular-nums text-ink outline-none focus:border-brand"
                      />
                      <Button type="button" variant="outline" size="sm" className="h-9 text-xs" onClick={() => void save(l, true)}>تفعيل</Button>
                      <Button type="button" variant="outline" size="sm" className="h-9 text-xs" onClick={() => void save(l, false)}>إلغاء</Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      )}
    </Card>
  );
}

export function SessionRevocationScreen() {
  const [rows, setRows] = useState<SessionRow[]>([]);
  const [state, setState] = useState<"revoked" | "all">("all");
  const [note, setNote] = useState<string | null>(null);

  const load = useCallback(async () => {
    const json = await fetch(`/api/v1/admin/sessions/revocations?state=${state}`).then((r) => r.json());
    setRows((json?.data?.sessions ?? []) as SessionRow[]);
  }, [state]);
  useEffect(() => { void load(); }, [load]);

  async function revoke(s: SessionRow) {
    const res = await fetch(`/api/v1/admin/sessions/${s.id}/revoke`, { method: "POST" });
    setNote(res.ok ? `تم إنهاء جلسة ${s.userName}` : "تعذر إنهاء الجلسة");
    await load();
  }

  return (
    <Card className="space-y-4 p-6">
      <SectionHeader
        icon={LogOut}
        title="مراجعة تسجيلات الخروج"
        count={rows.length}
        hint="الجلسات المنتهية والفعّالة — إنهاء الجلسة بيسجّل وقت الخروج ويقطع الوصول"
        actions={
          <select value={state} onChange={(e) => setState(e.target.value as "revoked" | "all")} className="h-9 rounded-xl border border-line bg-surface px-3 text-xs text-ink">
            <option value="all">كل الجلسات</option>
            <option value="revoked">المنتهية فقط</option>
          </select>
        }
      />
      {note && <p className="rounded-xl bg-surface2 px-3 py-2 text-xs font-semibold text-muted">{note}</p>}
      {rows.length === 0 ? (
        <p className="py-10 text-center text-base text-muted">لا توجد جلسات في هذه القائمة.</p>
      ) : (
        <>
        <MobileList
          items={rows}
          render={(s) => (
            <MobileRow
              key={s.id}
              title={s.userName}
              badge={s.revokedAt ? <Badge tone="danger">خرج</Badge> : <Badge tone="success">فعّالة</Badge>}
              meta={[
                { label: "البريد", value: s.userEmail },
                { label: "بدأت", value: formatDate(s.createdAt) },
                { label: "الخروج", value: s.revokedAt ? formatDate(s.revokedAt) : "—" },
              ]}
              actions={
                !s.revokedAt ? (
                  <Button type="button" variant="outline" size="sm" className="h-9 text-xs" onClick={() => void revoke(s)}>إنهاء الجلسة</Button>
                ) : undefined
              }
            />
          )}
        />
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[30rem] border-collapse text-sm">
            <thead>
              <tr className="border-b border-line">
                <th className={th}>المستخدم</th><th className={th}>بدأت</th><th className={th}>تنتهي</th><th className={th}>الخروج</th><th className={th}>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.id} className="border-b border-line/60">
                  <td className={td}><p className="font-semibold">{s.userName}</p><span className="text-xs text-muted" dir="ltr">{s.userEmail}</span></td>
                  <td className={cn(td, "tabular-nums text-muted")} dir="ltr">{formatDate(s.createdAt)}</td>
                  <td className={cn(td, "tabular-nums text-muted")} dir="ltr">{formatDate(s.expiresAt)}</td>
                  <td className={td}>{s.revokedAt ? <Badge tone="danger">خرج {formatDate(s.revokedAt)}</Badge> : <Badge tone="success">فعّالة</Badge>}</td>
                  <td className={td}>{!s.revokedAt && <Button type="button" variant="outline" size="sm" className="h-9 text-xs" onClick={() => void revoke(s)}>إنهاء</Button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      )}
    </Card>
  );
}
