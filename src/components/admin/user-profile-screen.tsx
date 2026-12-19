"use client";

import { useMemo, useState } from "react";
import { Badge, Card } from "@/components/ui";
import { SectionHeader } from "@/components/admin/primitives";
import { formatDate, formatEGP } from "@/lib/format";
import { cn } from "@/lib/utils";
import { UserRound } from "lucide-react";

/**
 * ملف المستخدم — one user's whole file on its own screen: the account, the
 * wallet, the subscriptions they hold and the orders they paid. Data comes from
 * the admin console's own lists, so nothing here talks to a new endpoint.
 */

type User = {
  id: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
  balanceCents: number;
  createdAt?: string;
  phone?: string | null;
};
type Subscription = { id: string; studentEmail?: string; studentName?: string; courseTitle: string; status: string; startsAt: string; endsAt: string | null; priceCents: number };
type Order = { id: string; studentEmail?: string; studentName?: string; courseTitle: string; status: string; totalCents: number; createdAt: string };

const ROLE: Record<string, string> = {
  student: "طالب", parent: "ولي أمر", teacher: "مدرّس", admin: "مدير", assistant: "مساعد", center: "سنتر",
};

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-line/60 py-2 text-sm last:border-0">
      <span className="shrink-0 text-xs font-bold text-muted">{label}</span>
      <span className="min-w-0 text-right font-semibold text-ink [overflow-wrap:anywhere]">{value}</span>
    </div>
  );
}

export function UserProfileScreen({ users, subscriptions, orders }: { users: User[]; subscriptions: Subscription[]; orders: Order[] }) {
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<string>("");

  const filtered = useMemo(() => {
    const needle = q.trim();
    const list = needle
      ? users.filter((u) => `${u.name} ${u.email}`.includes(needle))
      : users;
    return list.slice(0, 60);
  }, [users, q]);

  const user = users.find((u) => u.id === picked) ?? null;
  const mine = user ? subscriptions.filter((s) => s.studentEmail === user.email || s.studentName === user.name) : [];
  const myOrders = user ? orders.filter((o) => o.studentEmail === user.email || o.studentName === user.name) : [];
  const paidTotal = myOrders.filter((o) => o.status === "paid").reduce((sum, o) => sum + o.totalCents, 0);

  return (
    <div className="space-y-4">
      <Card className="space-y-4 p-6">
        <SectionHeader
          icon={UserRound}
          title="ملف المستخدم"
          count={users.length}
          hint="اختار المستخدم لعرض حسابه ومحفظته واشتراكاته وفواتيره في مكان واحد"
          actions={
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="ابحث بالاسم أو البريد…"
              className="h-9 w-56 rounded-xl border border-line bg-surface px-3 text-xs text-ink"
            />
          }
        />
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((u) => (
            <button
              key={u.id}
              type="button"
              onClick={() => setPicked(u.id)}
              className={cn(
                "cursor-pointer rounded-xl border p-3 text-right transition-colors",
                picked === u.id ? "border-brand bg-brand/5" : "border-line bg-surface hover:border-brand/40",
              )}
            >
              <p className="truncate text-sm font-extrabold text-ink">{u.name}</p>
              <p className="truncate text-xs text-muted" dir="ltr">{u.email}</p>
              <div className="mt-1.5 flex items-center gap-1.5">
                <Badge tone={u.isActive ? "success" : "muted"}>{u.isActive ? "نشط" : "معطل"}</Badge>
                <Badge tone="brand">{ROLE[u.role] ?? u.role}</Badge>
              </div>
            </button>
          ))}
        </div>
      </Card>

      {user && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="space-y-2 p-6">
            <SectionHeader icon={UserRound} title="الحساب" hint="بيانات الحساب والمحفظة" />
            <Row label="الاسم" value={user.name} />
            <Row label="البريد" value={<span dir="ltr">{user.email}</span>} />
            {user.phone && <Row label="التليفون" value={<span dir="ltr">{user.phone}</span>} />}
            <Row label="الرتبة" value={ROLE[user.role] ?? user.role} />
            <Row label="الحالة" value={<Badge tone={user.isActive ? "success" : "muted"}>{user.isActive ? "نشط ومفعل" : "مجمد / معطل"}</Badge>} />
            <Row label="المحفظة" value={<span className="tabular-nums text-brand">{formatEGP(user.balanceCents)}</span>} />
            {user.createdAt && <Row label="تاريخ التسجيل" value={<span dir="ltr">{formatDate(user.createdAt)}</span>} />}
          </Card>

          <Card className="space-y-2 p-6">
            <SectionHeader icon={UserRound} title="الملخص" count={mine.length + myOrders.length} hint="اشتراكات وفواتير صاحب الملف" />
            <Row label="اشتراكات" value={`${mine.length} (${mine.filter((s) => s.status === "active").length} نشط)`} />
            <Row label="فواتير" value={`${myOrders.length} (مدفوعة: ${myOrders.filter((o) => o.status === "paid").length})`} />
            <Row label="إجمالي المدفوع" value={<span className="tabular-nums">{formatEGP(paidTotal)}</span>} />
          </Card>

          <Card className="space-y-3 p-6 lg:col-span-2">
            <SectionHeader icon={UserRound} title="الاشتراكات" count={mine.length} hint="كل اشتراك بتاريخه وحالته" />
            {mine.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted">لا توجد اشتراكات لهذا المستخدم.</p>
            ) : (
              <div className="divide-y divide-line">
                {mine.map((s) => (
                  <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink">{s.courseTitle}</p>
                      <p className="text-xs text-muted" dir="ltr">{formatDate(s.startsAt)} → {s.endsAt ? formatDate(s.endsAt) : "مفتوح"}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge tone={s.status === "active" ? "success" : "muted"}>{s.status === "active" ? "نشط" : "منتهي"}</Badge>
                      <span className="text-xs font-bold tabular-nums text-ink">{formatEGP(s.priceCents)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
