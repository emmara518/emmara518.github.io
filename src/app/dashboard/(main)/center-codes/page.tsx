export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { isAdminRole } from "@/lib/rbac";
import { PageHeader } from "@/components/page-header";
import { CenterCodeForm } from "@/components/center-code-form";
import { listMyCenterCodeUses } from "@/lib/services/center-codes.service";
import { formatDate } from "@/lib/format";

export const metadata = { title: "محاضرات و اكواد السنتر" } satisfies Metadata;

/**
 * The reference's «محاضرات و اكواد السنتر» screen: a field for the 11-digit
 * card code, and the codes this student has already opened.
 */
export default async function CenterCodesPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/dashboard/center-codes");
  if (isAdminRole(user.role)) redirect("/admin");

  const uses = await listMyCenterCodeUses(user.id);

  return (
    <div className="space-y-5 pb-12">
      <PageHeader
        title="محاضرات و اكواد السنتر"
        subtitle="الاكواد اللي بتتاخد من السنتر لتشغيل المحاضرات."
        overline="السنتر"
      />

      <CenterCodeForm />

      {uses.length === 0 ? (
        <p className="rounded-[6px] border border-dashed border-sr-line bg-sr-panel px-6 py-12 text-center text-sm text-sr-muted">
          لسه مفيش اكواد مسجّلة علي حسابك.
        </p>
      ) : (
        <div className="overflow-hidden rounded-[6px] border border-sr-line bg-sr-panel">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-sr-line text-start text-xs text-sr-muted">
                <th className="px-4 py-3 text-start font-normal">الكود</th>
                <th className="px-4 py-3 text-start font-normal">الكورس</th>
                <th className="px-4 py-3 text-start font-normal">السنتر</th>
                <th className="px-4 py-3 text-start font-normal">تاريخ التفعيل</th>
              </tr>
            </thead>
            <tbody>
              {uses.map((u) => (
                <tr key={`${u.code}-${u.usedAt}`} className="border-b border-sr-line/60 last:border-0">
                  <td className="px-4 py-3 font-mono" dir="ltr">
                    {u.code}
                  </td>
                  <td className="px-4 py-3 font-bold text-sr-ink">{u.courseTitle}</td>
                  <td className="px-4 py-3 text-sr-muted">{u.centerName || "—"}</td>
                  <td className="px-4 py-3 text-sr-muted">{formatDate(u.usedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
