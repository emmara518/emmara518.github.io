"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge, Button, Card } from "@/components/ui";
import { SectionHeader } from "@/components/admin/primitives";
import { formatEGP } from "@/lib/format";
import { MobileList, MobileRow } from "@/components/admin/mobile-list";
import { cn } from "@/lib/utils";
import { FolderTree, Layers, ArrowRightLeft, Pencil } from "lucide-react";
import { ConfirmDialog, type ConfirmRequest } from "@/components/admin/confirm-dialog";

/**
 * Course structure screens, matching the reference panel:
 *   فئات الكورسات — the subscription types a stage page lists courses under
 *   المجموعات     — groups inside a course
 *   تعديل مجموعات الكورس — rename / reorder / disable one course's groups
 *   نقل مجموعات الكورس   — move or copy groups to another course
 */

type Category = {
  id: string; name: string; kind: string; description: string;
  priceCents: number; sortOrder: number; isActive: boolean; coursesCount: number;
};
type Section = {
  id: string; courseId: string; courseTitle: string; name: string;
  description: string; sortOrder: number; isActive: boolean;
};
type Course = { id: string; title: string };

const KIND_LABEL: Record<string, string> = {
  monthly: "إشتراك بالشهر",
  per_session: "إشتراك بالحصة",
  final_revision: "Final Revision",
  other: "كورسات أخرى",
};

const th = "whitespace-nowrap px-4 py-4 text-right text-xs font-bold text-muted";
const td = "px-4 py-4 align-middle text-sm text-ink";
const field = "w-full border-0 border-b border-line bg-transparent px-2 py-2 text-sm text-ink outline-none focus:border-brand";
const labelText = "text-xs font-bold text-muted";

async function getCourses(): Promise<Course[]> {
  const res = await fetch("/api/v1/admin/courses");
  const json = await res.json();
  const rows = (json?.data?.courses ?? []) as { id: string; title: string }[];
  return rows.map((c) => ({ id: c.id, title: c.title }));
}

export function CourseCategoriesScreen() {
  const [rows, setRows] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [note, setNote] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", kind: "monthly", price: "0", sortOrder: "0", description: "" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/admin/course-categories");
      const json = await res.json();
      if (res.ok) setRows(json.data.categories as Category[]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setNote(null);
    const res = await fetch("/api/v1/admin/course-categories", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: form.name, kind: form.kind,
        priceCents: Math.round(Number(form.price) * 100) || 0,
        sortOrder: Number(form.sortOrder) || 0, description: form.description,
      }),
    });
    const json = await res.json();
    if (!res.ok) { setNote(json?.error?.message ?? "تعذر حفظ الفئة"); return; }
    setNote("تمت إضافة الفئة");
    setForm({ name: "", kind: "monthly", price: "0", sortOrder: "0", description: "" });
    await load();
  }

  async function toggle(c: Category) {
    const res = await fetch(`/api/v1/admin/course-categories/${c.id}`, {
      method: "PATCH", headers: { "content-type": "application/json" },
      body: JSON.stringify({ isActive: !c.isActive }),
    });
    setNote(res.ok ? `${c.isActive ? "تم تعطيل" : "تم تفعيل"} «${c.name}»` : "تعذر تحديث الفئة");
    await load();
  }

  return (
    <div className="space-y-4">
      <Card className="space-y-4 p-6">
        <SectionHeader icon={FolderTree} title="اضافه وتعديل فئات الكورسات" hint="الفئات هي أنواع الاشتراك اللي بتظهر بيها الكورسات في صفحة الصف" />
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block space-y-1">
            <span className={labelText}>اسم الفئة</span>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required minLength={2} placeholder="إشتراك بالشهر" className={field} />
          </label>
          <label className="block space-y-1">
            <span className={labelText}>النوع</span>
            <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })} className={field}>
              <option value="monthly">إشتراك بالشهر</option>
              <option value="per_session">إشتراك بالحصة</option>
              <option value="final_revision">Final Revision</option>
              <option value="other">كورسات أخرى</option>
            </select>
          </label>
          <label className="block space-y-1">
            <span className={labelText}>السعر (ج.م)</span>
            <input value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} type="number" min="0" className={field} />
          </label>
          <label className="block space-y-1">
            <span className={labelText}>الترتيب</span>
            <input value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} type="number" min="0" className={field} />
          </label>
          <label className="block space-y-1 sm:col-span-2 lg:col-span-4">
            <span className={labelText}>الوصف</span>
            <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="وصف قصير يظهر للطالب" className={field} />
          </label>
          <div className="flex items-center gap-4 sm:col-span-2 lg:col-span-4">
            <Button type="submit">إضافة الفئة</Button>
            {note && <span className="text-xs font-semibold text-muted">{note}</span>}
          </div>
        </form>
      </Card>

      <Card className="space-y-4 p-6">
        <SectionHeader icon={FolderTree} title="الفئات الحالية" count={rows.length} hint="عدد الكورسات تحت كل فئة محسوب من الكورسات نفسها" />
        {loading ? (
          <p className="py-10 text-center text-[18px] text-muted">جارِ التحميل…</p>
        ) : (
          <>
          <MobileList
            items={rows}
            render={(c) => (
              <MobileRow
                key={c.id}
                title={c.name}
                badge={<Badge tone={c.isActive ? "success" : "muted"}>{c.isActive ? "مفعّلة" : "معطّلة"}</Badge>}
                meta={[
                  { label: "النوع", value: KIND_LABEL[c.kind] ?? c.kind },
                  { label: "السعر", value: c.priceCents ? formatEGP(c.priceCents) : "—" },
                  { label: "عدد الكورسات", value: c.coursesCount },
                  { label: "الترتيب", value: c.sortOrder },
                ]}
                actions={
                  <Button type="button" variant="outline" size="sm" className="h-9 text-xs" onClick={() => void toggle(c)}>
                    {c.isActive ? "تعطيل" : "تفعيل"}
                  </Button>
                }
              />
            )}
          />
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[38rem] border-collapse text-sm">
              <thead>
                <tr className="border-b border-line">
                  <th className={th}>الفئة</th><th className={th}>النوع</th><th className={th}>السعر</th>
                  <th className={th}>عدد الكورسات</th><th className={th}>الترتيب</th><th className={th}>الحالة</th><th className={th}>إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.id} className="border-b border-line/60">
                    <td className={td}>
                      <p className="font-semibold">{c.name}</p>
                      {c.description && <p className="text-xs text-muted">{c.description}</p>}
                    </td>
                    <td className={td}><Badge tone="brand">{KIND_LABEL[c.kind] ?? c.kind}</Badge></td>
                    <td className={cn(td, "tabular-nums")}>{c.priceCents ? formatEGP(c.priceCents) : "—"}</td>
                    <td className={cn(td, "tabular-nums")}>{c.coursesCount}</td>
                    <td className={cn(td, "tabular-nums")}>{c.sortOrder}</td>
                    <td className={td}><Badge tone={c.isActive ? "success" : "muted"}>{c.isActive ? "مفعّلة" : "معطّلة"}</Badge></td>
                    <td className={td}>
                      <Button type="button" variant="outline" size="sm" className="h-9 text-xs" onClick={() => void toggle(c)}>
                        {c.isActive ? "تعطيل" : "تفعيل"}
                      </Button>
                    </td>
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

export function CourseSectionsScreen({ mode }: { mode: "manage" | "edit" | "move" }) {
  const [courses, setCourses] = useState<Course[]>([]);
  const [rows, setRows] = useState<Section[]>([]);
  const [loading, setLoading] = useState(true);
  const [note, setNote] = useState<string | null>(null);
  const [courseId, setCourseId] = useState("");
  const [targetId, setTargetId] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [moveMode, setMoveMode] = useState<"move" | "copy">("move");
  const [form, setForm] = useState({ name: "", description: "", sortOrder: "0" });
  const [drafts, setDrafts] = useState<Record<string, { name: string; sortOrder: string }>>({});
  const [confirmReq, setConfirmReq] = useState<ConfirmRequest | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [cs, sec] = await Promise.all([
        getCourses(),
        fetch(`/api/v1/admin/course-sections${courseId ? `?courseId=${courseId}` : ""}`).then((r) => r.json()),
      ]);
      setCourses(cs);
      setRows((sec?.data?.sections ?? []) as Section[]);
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => { void load(); }, [load]);

  const visible = useMemo(() => (courseId ? rows.filter((r) => r.courseId === courseId) : rows), [rows, courseId]);

  async function addSection(e: React.FormEvent) {
    e.preventDefault();
    setNote(null);
    const res = await fetch("/api/v1/admin/course-sections", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ courseId, name: form.name, description: form.description, sortOrder: Number(form.sortOrder) || 0 }),
    });
    const json = await res.json();
    setNote(res.ok ? "تمت إضافة المجموعة" : (json?.error?.message ?? "تعذر الحفظ"));
    if (res.ok) { setForm({ name: "", description: "", sortOrder: "0" }); await load(); }
  }

  async function saveRow(s: Section) {
    const draft = drafts[s.id];
    const res = await fetch(`/api/v1/admin/course-sections/${s.id}`, {
      method: "PATCH", headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: draft?.name ?? s.name, sortOrder: Number(draft?.sortOrder ?? s.sortOrder) }),
    });
    setNote(res.ok ? `تم حفظ «${draft?.name ?? s.name}»` : "تعذر الحفظ");
    await load();
  }

  async function toggleRow(s: Section) {
    const res = await fetch(`/api/v1/admin/course-sections/${s.id}`, {
      method: "PATCH", headers: { "content-type": "application/json" },
      body: JSON.stringify({ isActive: !s.isActive }),
    });
    setNote(res.ok ? `${s.isActive ? "تم تعطيل" : "تم تفعيل"} «${s.name}»` : "تعذر التحديث");
    await load();
  }

  /* Deleting a group used to fire on one click with no way back. It stays a
     hard delete, so the press now asks first and points at تعطيل, which is the
     reversible way to take the group off the course. */
  function removeRow(s: Section) {
    setConfirmReq({
      title: `حذف مجموعة «${s.name}»؟`,
      description: "الحذف نهائي ومفيش استرجاع. لو عايز تشيلها من الكورس مؤقتًا استخدم «تعطيل» بدل الحذف.",
      confirmLabel: "حذف نهائي",
      tone: "danger",
      onConfirm: async () => {
        const res = await fetch(`/api/v1/admin/course-sections/${s.id}`, { method: "DELETE" });
        setNote(res.ok ? `تم حذف «${s.name}»` : "تعذر الحذف");
        await load();
      },
    });
  }

  async function doMove() {
    setNote(null);
    const res = await fetch("/api/v1/admin/course-sections/move", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ fromCourseId: courseId, toCourseId: targetId, sectionIds: picked, mode: moveMode }),
    });
    const json = await res.json();
    if (!res.ok) { setNote(json?.error?.message ?? "تعذر النقل"); return; }
    const d = json.data as { moved: number; copied: number; skipped: string[] };
    setNote(
      `${moveMode === "move" ? "اتنقل" : "اتنسخ"} ${moveMode === "move" ? d.moved : d.copied} مجموعة` +
        (d.skipped.length ? ` · اتجاهل ${d.skipped.length} (اسم مكرر): ${d.skipped.join("، ")}` : ""),
    );
    setPicked([]);
    await load();
  }

  const titles = {
    manage: { title: "اضافة و تعديل المجموعات", hint: "المجموعة هي تقسيم داخل الكورس بيتجمع فيه الطلاب" },
    edit: { title: "تعديل مجموعات الكورس", hint: "اختار الكورس وعدّل اسم أو ترتيب أو حالة كل مجموعة" },
    move: { title: "نقل مجموعات الكورس", hint: "انقل أو انسخ مجموعات من كورس لكورس — العملية بتتسجل في سجل التدقيق" },
  } as const;

  return (
    <div className="space-y-4">
      <Card className="space-y-4 p-6">
        <SectionHeader
          icon={mode === "move" ? ArrowRightLeft : mode === "edit" ? Pencil : Layers}
          title={titles[mode].title}
          hint={titles[mode].hint}
          actions={
            <select value={courseId} onChange={(e) => { setCourseId(e.target.value); setPicked([]); }} className="h-9 rounded-[12px] border border-line bg-surface px-4 text-xs text-ink">
              <option value="">كل الكورسات</option>
              {courses.map((c) => (<option key={c.id} value={c.id}>{c.title}</option>))}
            </select>
          }
        />

        {mode === "manage" && (
          <form onSubmit={addSection} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block space-y-1">
              <span className={labelText}>اسم المجموعة</span>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required minLength={2} placeholder="مجموعة أ" className={field} />
            </label>
            <label className="block space-y-1">
              <span className={labelText}>الوصف</span>
              <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={field} />
            </label>
            <label className="block space-y-1">
              <span className={labelText}>الترتيب</span>
              <input value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} type="number" min="0" className={field} />
            </label>
            <div className="flex items-end">
              <Button type="submit" disabled={!courseId} className="w-full">إضافة المجموعة</Button>
            </div>
          </form>
        )}

        {mode === "move" && (
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block space-y-1">
              <span className={labelText}>إلى كورس</span>
              <select value={targetId} onChange={(e) => setTargetId(e.target.value)} className={field}>
                <option value="">اختار الكورس الهدف</option>
                {courses.filter((c) => c.id !== courseId).map((c) => (<option key={c.id} value={c.id}>{c.title}</option>))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className={labelText}>العملية</span>
              <select value={moveMode} onChange={(e) => setMoveMode(e.target.value as "move" | "copy")} className={field}>
                <option value="move">نقل</option>
                <option value="copy">نسخ</option>
              </select>
            </label>
            <div className="flex items-end">
              <Button type="button" onClick={() => void doMove()} disabled={!courseId || !targetId || picked.length === 0} className="w-full">
                تنفيذ ({picked.length})
              </Button>
            </div>
          </div>
        )}

        {note && <p className="rounded-[12px] bg-surface2 px-4 py-2 text-xs font-semibold text-muted">{note}</p>}
      </Card>

      <Card className="space-y-4 p-6">
        <SectionHeader icon={Layers} title="المجموعات" count={visible.length} hint={courseId ? "مجموعات الكورس المختار" : "كل المجموعات — اختار كورس للتصفية"} />
        {loading ? (
          <p className="py-10 text-center text-[18px] text-muted">جارٍ التحميل…</p>
        ) : visible.length === 0 ? (
          <p className="py-10 text-center text-[18px] text-muted">لا توجد مجموعات بعد.</p>
        ) : (
          <>
          <MobileList
            items={visible}
            render={(s) => {
              const draft = drafts[s.id] ?? { name: s.name, sortOrder: String(s.sortOrder) };
              return (
                <MobileRow
                  key={s.id}
                  title={mode === "edit" ? (
                    <input
                      value={draft.name}
                      onChange={(e) => setDrafts({ ...drafts, [s.id]: { ...draft, name: e.target.value } })}
                      className="w-full rounded-[12px] border border-line bg-surface px-2 py-2 text-sm font-semibold text-ink"
                    />
                  ) : s.name}
                  badge={<Badge tone={s.isActive ? "success" : "muted"}>{s.isActive ? "مفعّلة" : "معطّلة"}</Badge>}
                  meta={[
                    { label: "الكورس", value: s.courseTitle },
                    { label: "الترتيب", value: s.sortOrder },
                  ]}
                  actions={
                    <>
                      {mode === "move" && (
                        <label className="flex items-center gap-2 text-xs font-bold text-muted">
                          <input
                            type="checkbox"
                            checked={picked.includes(s.id)}
                            onChange={(e) => setPicked(e.target.checked ? [...picked, s.id] : picked.filter((x) => x !== s.id))}
                          />
                          اختيار
                        </label>
                      )}
                      {mode === "edit" && (
                        <Button type="button" variant="outline" size="sm" className="h-9 text-xs" onClick={() => void saveRow(s)}>حفظ</Button>
                      )}
                      <Button type="button" variant="outline" size="sm" className="h-9 text-xs" onClick={() => void toggleRow(s)}>
                        {s.isActive ? "تعطيل" : "تفعيل"}
                      </Button>
                      {mode === "edit" && (
                        <Button type="button" variant="outline" size="sm" className="h-9 text-xs" onClick={() => removeRow(s)}>حذف</Button>
                      )}
                    </>
                  }
                />
              );
            }}
          />
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[36rem] border-collapse text-sm">
              <thead>
                <tr className="border-b border-line">
                  {mode === "move" && <th className={th}>اختيار</th>}
                  <th className={th}>المجموعة</th><th className={th}>الكورس</th><th className={th}>الترتيب</th>
                  <th className={th}>الحالة</th><th className={th}>إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((s) => {
                  const draft = drafts[s.id] ?? { name: s.name, sortOrder: String(s.sortOrder) };
                  return (
                    <tr key={s.id} className="border-b border-line/60">
                      {mode === "move" && (
                        <td className={td}>
                          <input type="checkbox" checked={picked.includes(s.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, s.id] : picked.filter((x) => x !== s.id))} aria-label={`اختيار ${s.name}`} />
                        </td>
                      )}
                      <td className={td}>
                        {mode === "edit" ? (
                          <input value={draft.name} onChange={(e) => setDrafts({ ...drafts, [s.id]: { ...draft, name: e.target.value } })} className="w-full border-0 border-b border-line bg-transparent px-2 py-2 text-sm font-semibold text-ink outline-none focus:border-brand" />
                        ) : (
                          <p className="font-semibold">{s.name}</p>
                        )}
                        {s.description && <p className="text-xs text-muted">{s.description}</p>}
                      </td>
                      <td className={cn(td, "text-muted")}>{s.courseTitle}</td>
                      <td className={td}>
                        {mode === "edit" ? (
                          <input value={draft.sortOrder} onChange={(e) => setDrafts({ ...drafts, [s.id]: { ...draft, sortOrder: e.target.value } })} type="number" min="0" className="w-16 border-0 border-b border-line bg-transparent px-2 py-2 text-sm tabular-nums text-ink outline-none focus:border-brand" />
                        ) : (
                          <span className="tabular-nums">{s.sortOrder}</span>
                        )}
                      </td>
                      <td className={td}><Badge tone={s.isActive ? "success" : "muted"}>{s.isActive ? "مفعّلة" : "معطّلة"}</Badge></td>
                      <td className={td}>
                        <div className="flex flex-wrap gap-2">
                          {mode === "edit" && (
                            <Button type="button" variant="outline" size="sm" className="h-9 text-xs" onClick={() => void saveRow(s)}>حفظ</Button>
                          )}
                          <Button type="button" variant="outline" size="sm" className="h-9 text-xs" onClick={() => void toggleRow(s)}>
                            {s.isActive ? "تعطيل" : "تفعيل"}
                          </Button>
                          {mode === "edit" && (
                            <Button type="button" variant="outline" size="sm" className="h-9 text-xs" onClick={() => removeRow(s)}>حذف</Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        )}
      </Card>
      <ConfirmDialog request={confirmReq} onDone={() => setConfirmReq(null)} />
    </div>
  );
}
