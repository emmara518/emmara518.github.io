export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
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
  /* The reference counts sign-outs, not sign-ins: «عدد مرات تسجيل الخروج خلال
     اليوم» and «تلقائي من خلال التسجيل في جهاز آخر». A session row already
     carries both answers — `revokedAt` is a deliberate sign-out, and a row that
     expired without it is an automatic one — so the numbers are read from the
     same table the list uses instead of being inferred. */
  const all = await db
    .select({
      id: sessions.id,
      createdAt: sessions.createdAt,
      expiresAt: sessions.expiresAt,
      revokedAt: sessions.revokedAt,
      userAgent: sessions.userAgent,
    })
    .from(sessions)
    .where(eq(sessions.userId, user.id))
    .orderBy(desc(sessions.createdAt));

  const rows = all.filter((r) => !r.revokedAt && new Date(r.expiresAt).getTime() >= now);
  const manualLogoutsToday = all.filter(
    (r) => r.revokedAt && now - new Date(r.revokedAt).getTime() < DAY,
  ).length;
  const automaticLogoutsToday = all.filter(
    (r) =>
      !r.revokedAt &&
      new Date(r.expiresAt).getTime() < now &&
      now - new Date(r.expiresAt).getTime() < DAY,
  ).length;

  /* The reference repeats the same pair for the week («خلال الاسبوع»). */
  const WEEK = DAY * 7;
  const manualLogoutsWeek = all.filter(
    (r) => r.revokedAt && now - new Date(r.revokedAt).getTime() < WEEK,
  ).length;
  const automaticLogoutsWeek = all.filter(
    (r) =>
      !r.revokedAt &&
      new Date(r.expiresAt).getTime() < now &&
      now - new Date(r.expiresAt).getTime() < WEEK,
  ).length;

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
          <p className="text-sm font-bold text-sr-muted">عدد مرات تسجيل الخروج خلال اليوم</p>
          <p className="mt-2 text-3xl font-bold text-sr-ink">{manualLogoutsToday}</p>
          {manualLogoutsToday === 0 ? (
            <p className="mt-1 text-xs text-sr-muted">لم يتم تسجيل الخروج بواسطة المستخدم اليوم</p>
          ) : null}
        </div>
        <div className="rounded-[6px] border border-[#cbd5e1] bg-sr-panel p-5">
          <p className="text-sm font-bold text-sr-muted">تلقائي من خلال التسجيل في جهاز آخر</p>
          <p className="mt-2 text-3xl font-bold text-sr-ink">{automaticLogoutsToday}</p>
        </div>
        <div className="rounded-[6px] border border-[#cbd5e1] bg-sr-panel p-5">
          <p className="text-sm font-bold text-sr-muted">عدد مرات تسجيل الخروج خلال الاسبوع</p>
          <p className="mt-2 text-3xl font-bold text-sr-ink">{manualLogoutsWeek}</p>
          {manualLogoutsWeek === 0 ? (
            <p className="mt-1 text-xs text-sr-muted">لم يتم تسجيل الخروج بواسطة المستخدم خلال الاسبوع</p>
          ) : null}
        </div>
        <div className="rounded-[6px] border border-[#cbd5e1] bg-sr-panel p-5">
          <p className="text-sm font-bold text-sr-muted">تلقائي من خلال التسجيل في جهاز آخر</p>
          <p className="mt-2 text-3xl font-bold text-sr-ink">{automaticLogoutsWeek}</p>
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
