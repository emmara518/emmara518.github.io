export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { and, desc, eq, gte } from "drizzle-orm";
import { db } from "@/db";
import { sessions } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { isAdminRole } from "@/lib/rbac";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "الآمان وتاريخ تسجيل الدخول" };

const DAY = 24 * 60 * 60 * 1000;

/**
 * «الآمان وتاريخ تسجيل الدخول» — the reference's table. Our sessions table
 * stores only the token, the owner and the two timestamps: there is no user
 * agent column, so the device / OS / browser cells show «—» instead of a
 * guess. Adding those means a schema change, which is not ours to make.
 */
export default async function SecurityPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/dashboard/security");
  if (isAdminRole(user.role)) redirect("/admin");

  const now = Date.now();
  const rows = await db
    .select({
      id: sessions.id,
      createdAt: sessions.createdAt,
      expiresAt: sessions.expiresAt,
      userAgent: sessions.userAgent,
    })
    .from(sessions)
    .where(and(eq(sessions.userId, user.id), gte(sessions.expiresAt, new Date(now))))
    .orderBy(desc(sessions.createdAt));

  const day = rows.filter((r) => now - new Date(r.createdAt).getTime() < DAY).length;
  const week = rows.filter((r) => now - new Date(r.createdAt).getTime() < 7 * DAY).length;

  const dateFmt = new Intl.DateTimeFormat("ar-EG", { dateStyle: "medium", timeStyle: "short" });

  /* The raw user-agent is stored as the browser sent it; the split into
     device / OS / browser happens here so the row keeps the original. */
  function describe(ua: string | null) {
    if (!ua) return { device: "—", name: "—", os: "—", browser: "—" };
    const mobile = /Mobile|Android|iPhone|iPad/i.test(ua);
    const os = /Windows NT/i.test(ua)
      ? "Windows"
      : /Android/i.test(ua)
        ? "Android"
        : /iPhone|iPad|iOS/i.test(ua)
          ? "iOS"
          : /Mac OS X/i.test(ua)
            ? "macOS"
            : /Linux/i.test(ua)
              ? "Linux"
              : "—";
    const browser = /Edg\//i.test(ua)
      ? "Edge"
      : /OPR\//i.test(ua)
        ? "Opera"
        : /Chrome\//i.test(ua)
          ? "Chrome"
          : /Safari\//i.test(ua)
            ? "Safari"
            : /Firefox\//i.test(ua)
              ? "Firefox"
              : "—";
    return { device: mobile ? "موبايل" : "كمبيوتر", name: mobile ? "جهاز محمول" : "كمبيوتر", os, browser };
  }

  return (
    <div className="space-y-5 pb-12">
      <PageHeader
        title="الآمان و تاريخ تسجيل الدخول"
        subtitle="كل جلسة مفتوحة على حسابك وتاريخها."
        overline="الآمان"
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-[6px] border border-[#cbd5e1] bg-sr-panel p-5">
          <p className="text-sm font-bold text-sr-muted">تسجيل الدخول خلال اليوم</p>
          <p className="mt-2 text-3xl font-bold text-sr-ink">{day}</p>
        </div>
        <div className="rounded-[6px] border border-[#cbd5e1] bg-sr-panel p-5">
          <p className="text-sm font-bold text-sr-muted">تسجيل الدخول خلال الأسبوع</p>
          <p className="mt-2 text-3xl font-bold text-sr-ink">{week}</p>
        </div>
      </div>

      <div className="overflow-hidden rounded-[6px] border border-[#cbd5e1]">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="bg-sr-panel text-sr-muted">
              <tr>
                {["نوع الجهاز", "اسم الجهاز", "نظام التشغيل", "المتصفح", "اخر نشاط", "تاريخ تسجيل الدخول"].map((h) => (
                  <th key={h} className="px-4 py-3 text-start font-bold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-sr-line">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sr-muted">
                    لا توجد جلسات مسجّلة.
                  </td>
                </tr>
              ) : (
                rows.map((r) => {
                  const d = describe(r.userAgent);
                  return (
                  <tr key={r.id} className="text-sr-ink">
                    <td className="px-4 py-3">{d.device}</td>
                    <td className="px-4 py-3">{d.name}</td>
                    <td className="px-4 py-3">{d.os}</td>
                    <td className="px-4 py-3">{d.browser}</td>
                    <td className="px-4 py-3">{dateFmt.format(new Date(r.createdAt))}</td>
                    <td className="px-4 py-3">{dateFmt.format(new Date(r.createdAt))}</td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-sr-line bg-sr-panel px-4 py-3 text-xs text-sr-muted">
          <span>
            صفوف الصفحة : 1-{rows.length} من {rows.length}
          </span>
          <span className="rounded-[6px] border border-sr-line px-3 py-1">1</span>
        </div>
      </div>

      <p className="text-xs text-sr-muted">
        الجلسات القديمة اتسجلت قبل ما نخزّن بيانات المتصفح، فخاناتها «—»؛ الجلسات الجديدة بتتسجّل كاملة.
      </p>
    </div>
  );
}
