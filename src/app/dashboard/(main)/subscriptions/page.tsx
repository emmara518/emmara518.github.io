export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { isAdminRole } from "@/lib/rbac";
import { listMyEnrollments } from "@/lib/services/dashboard.service";
import { PageHeader } from "@/components/page-header";
import { ExcelDownload } from "@/components/excel-download";

export const metadata: Metadata = { title: "الاشتراكات" };

/** «الاشتراكات» — the enrollments the student holds, in the reference's table
 *  shape: course, price, and when it started. */
export default async function SubscriptionsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/dashboard/subscriptions");
  if (isAdminRole(user.role)) redirect("/admin");

  const enrollments = await listMyEnrollments(user);
  const dateFmt = new Intl.DateTimeFormat("ar-EG", { dateStyle: "medium" });

  return (
    <div className="space-y-5 pb-12">
      <PageHeader
        title="الاشتراكات"
        subtitle={`${enrollments.length} اشتراك`}
        overline="الاشتراكات"
        actions={<ExcelDownload type="subscriptions" />}
      />

      <div className="skin-subs overflow-hidden rounded-[6px] border border-[#cbd5e1]">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-sm">
            <thead className="bg-sr-panel text-sr-muted">
              <tr>
                {["الكورس", "التقدم", "تاريخ الاشتراك", ""].map((h) => (
                  <th key={h} className="px-4 py-3 text-start font-bold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-sr-line">
              {enrollments.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-sr-muted">
                    لا توجد بيانات
                  </td>
                </tr>
              ) : (
                enrollments.map((e) => (
                  <tr key={e.id} className="text-sr-ink">
                    <td className="px-4 py-3 font-bold">{e.title}</td>
                    <td className="px-4 py-3">{e.progress.completed}/{e.progress.total} فيديو</td>
                    <td className="px-4 py-3">{dateFmt.format(new Date(e.startsAt))}</td>
                    <td className="px-4 py-3">
                      <Link href={`/dashboard/courses/${e.slug}`} className="text-sr-primary hover:underline">
                        دخول الكورس
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
