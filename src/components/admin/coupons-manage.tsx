"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Badge, Button, Card } from "@/components/ui";
import { SectionHeader } from "@/components/admin/primitives";
import { MobileList, MobileRow } from "@/components/admin/mobile-list";
import { formatDate, formatEGP } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Ticket, Plus } from "lucide-react";

/**
 * اضافة وتعديل الكوبونات — the reference keeps a coupon screen next to the code
 * generator: one coupon is a discount rule (percent, wallet credit or a course
 * unlock), and the generator prints batches of codes that carry one.
 */

type Coupon = {
  id: string;
  code: string;
  percentOff: number;
  maxUses: number;
  usedCount: number;
  isActive: boolean;
  createdAt: string;
  expiresAt: string | null;
  amountCents: number | null;
  courseId: string | null;
  kind: "course_percent" | "wallet_balance" | "course_access";
};
type Course = { id: string; title: string };

const th = "whitespace-nowrap px-4 py-4 text-right text-xs font-bold text-muted";
const td = "px-4 py-4 align-middle text-sm text-ink";
const field = "w-full border-0 border-b border-line bg-transparent px-2 py-2 text-sm text-ink outline-none focus:border-brand";
const lbl = "text-xs font-bold text-muted";

const KIND: Record<string, string> = {
  course_percent: "خصم على كورس",
  wallet_balance: "رصيد محفظة",
  course_access: "فتح كورس",
};

export function CouponsManageScreen({
  coupons,
  courses,
  mode = "both",
}: {
  coupons: Coupon[];
  courses: Course[];
  /** The reference splits «انشاء كوبونات فردية» from «اضافة و تعديل الكوبونات»;
      the same screen serves both, each with only its own half. */
  mode?: "create" | "manage" | "table" | "both";
}) {
  const router = useRouter();
  const [form, setForm] = useState({ code: "", kind: "course_percent", percentOff: "10", amountEgp: "", courseId: "", maxUses: "100" });
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setNote(null);
    const body: Record<string, unknown> = {
      code: form.code.trim().toUpperCase(),
      kind: form.kind,
      percentOff: Number(form.percentOff) || 10,
      maxUses: Number(form.maxUses) || 100,
    };
    if (form.kind === "wallet_balance") body.amountEgp = Number(form.amountEgp) || 0;
    if (form.kind === "course_access") body.courseId = form.courseId || undefined;

    const res = await fetch("/api/v1/admin/coupons", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setNote(json?.error?.message ?? "تعذر إنشاء الكوبون");
      return;
    }
    setNote(`تم إنشاء الكوبون ${body.code}`);
    setForm({ ...form, code: "", amountEgp: "" });
    router.refresh();
  }

  /* The three rows say what they show: «انشاء كوبونات فردية» is the form alone,
     «اضافه و تعديل الكوبونات» is the form over the list, «جدول الكوبونات» is the
     list alone. The old pair had manage and table the wrong way round, so the
     add/edit row opened a list with no form in it. */
  const showCreate = mode !== "table";
  const showManage = mode !== "create";
  const tableOnly = mode === "table";

  return (
    <div className="space-y-4">
      {showCreate ? (
        <Card className="space-y-4 p-6">
        <SectionHeader
          icon={Plus}
          title={mode === "create" ? "انشاء كوبونات فردية" : "اضافة و تعديل الكوبونات"}
          hint="الكوبون هو قاعدة الخصم نفسها — الأكواد اللي بتتطبع منه بتتولد من «انشاء اكواد»"
        />
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          <label className="block space-y-1 lg:col-span-2">
            <span className={lbl}>كود الكوبون</span>
            <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} required minLength={3} placeholder="SUMMER-25" className={cn(field, "font-mono")} dir="ltr" />
          </label>
          <label className="block space-y-1">
            <span className={lbl}>النوع</span>
            <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })} className={field}>
              <option value="course_percent">خصم على كورس</option>
              <option value="wallet_balance">رصيد محفظة</option>
              <option value="course_access">فتح كورس</option>
            </select>
          </label>
          {form.kind === "course_percent" && (
            <label className="block space-y-1">
              <span className={lbl}>نسبة الخصم %</span>
              <input value={form.percentOff} onChange={(e) => setForm({ ...form, percentOff: e.target.value })} type="number" min="1" max="90" className={field} />
            </label>
          )}
          {form.kind === "wallet_balance" && (
            <label className="block space-y-1">
              <span className={lbl}>قيمة الرصيد (ج.م)</span>
              <input value={form.amountEgp} onChange={(e) => setForm({ ...form, amountEgp: e.target.value })} type="number" min="5" className={field} />
            </label>
          )}
          {form.kind === "course_access" && (
            <label className="block space-y-1 lg:col-span-2">
              <span className={lbl}>الكورس</span>
              <select value={form.courseId} onChange={(e) => setForm({ ...form, courseId: e.target.value })} className={field} required>
                <option value="">اختار الكورس</option>
                {courses.map((c) => (<option key={c.id} value={c.id}>{c.title}</option>))}
              </select>
            </label>
          )}
          <label className="block space-y-1">
            <span className={lbl}>أقصى استخدامات</span>
            <input value={form.maxUses} onChange={(e) => setForm({ ...form, maxUses: e.target.value })} type="number" min="1" className={field} />
          </label>
          <div className="flex items-end lg:col-span-2">
            <Button type="submit" disabled={busy} className="w-full gap-2">
              <Plus size={14} /> {busy ? "جارِ الإنشاء…" : "إنشاء الكوبون"}
            </Button>
          </div>
          {note && <p className="rounded-[12px] bg-surface2 px-4 py-2 text-xs font-semibold text-muted sm:col-span-2 lg:col-span-6">{note}</p>}
        </form>
        </Card>
      ) : null}

      {showManage ? (
      <Card className="space-y-4 p-6">
        <SectionHeader
          icon={Ticket}
          title={tableOnly ? "جدول الكوبونات" : "الكوبونات"}
          count={coupons.length}
          hint={tableOnly ? "كل الكوبونات وأكوادها وحالتها في جدول واحد" : "كل كوبون باستخدامه وحالته"}
        />
        {coupons.length === 0 ? (
          <p className="py-10 text-center text-[18px] text-muted">لا توجد كوبونات بعد.</p>
        ) : (
          <>
            <MobileList
              items={coupons}
              render={(c) => (
                <MobileRow
                  key={c.id}
                  title={<span className="font-mono" dir="ltr">{c.code}</span>}
                  badge={<Badge tone={c.isActive ? "success" : "muted"}>{c.isActive ? "فعال" : "معطل"}</Badge>}
                  meta={[
                    { label: "النوع", value: KIND[c.kind] ?? c.kind },
                    { label: "القيمة", value: c.percentOff ? `${c.percentOff}%` : c.amountCents ? formatEGP(c.amountCents) : "—" },
                    { label: "الاستخدام", value: `${c.usedCount} / ${c.maxUses}` },
                    { label: "الصلاحية", value: c.expiresAt ? formatDate(c.expiresAt) : "غير محدد" },
                  ]}
                />
              )}
            />
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[36rem] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-line">
                    <th className={th}>الكود</th><th className={th}>النوع</th><th className={th}>القيمة</th>
                    <th className={th}>الاستخدام</th><th className={th}>الصلاحية</th><th className={th}>الحالة</th>
                  </tr>
                </thead>
                <tbody>
                  {coupons.map((c) => (
                    <tr key={c.id} className="border-b border-line/60">
                      <td className={cn(td, "font-mono font-semibold")} dir="ltr">{c.code}</td>
                      <td className={td}><Badge tone="brand">{KIND[c.kind] ?? c.kind}</Badge></td>
                      <td className={cn(td, "tabular-nums")}>{c.percentOff ? `${c.percentOff}%` : c.amountCents ? formatEGP(c.amountCents) : "—"}</td>
                      <td className={cn(td, "tabular-nums")}>{c.usedCount} / {c.maxUses}</td>
                      <td className={cn(td, "tabular-nums text-muted")} dir="ltr">{c.expiresAt ? formatDate(c.expiresAt) : "غير محدد"}</td>
                      <td className={td}><Badge tone={c.isActive ? "success" : "muted"}>{c.isActive ? "فعال" : "معطل"}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>
      ) : null}
    </div>
  );
}
