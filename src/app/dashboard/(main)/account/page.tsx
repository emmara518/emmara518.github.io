export const dynamic = "force-dynamic";
export const revalidate = 0;

import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { isAdminRole } from "@/lib/rbac";
import { getStudentDashboard } from "@/lib/services/dashboard.service";
import { StudentOverview } from "@/components/student-overview";
import { buttonStyles } from "@/components/ui";

export const metadata: Metadata = { title: "ملف المستخدم" };

/**
 * «ملف المستخدم» is the reference's profile screen: the student's identity and
 * the two statistics blocks — not a settings form. Measured on their
 * /me/user/ (dark, 1600px, 2026-12-19): the name at 24px, «احصائيات كورساتك»
 * with three rings, then «احصائياتك علي المنصة» with four counters.
 *
 * Editing the account still lives at /dashboard/settings, reachable from the
 * link below and from the user menu; the reference has no settings form, so it
 * stays our own extra screen rather than replacing this one.
 */
export default async function AccountPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/dashboard/account");
  if (isAdminRole(user.role)) redirect("/admin");

  const data = await getStudentDashboard(user);

  return (
    <div className="space-y-6 pb-12">
      <StudentOverview
        identity={data.identity}
        courses={data.enrollments.map((e) => ({
          id: e.courseId,
          title: e.title,
          progress: e.progress,
        }))}
        stats={data.stats}
      />

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-[6px] border border-line bg-surface px-6 py-4">
        <p className="text-sm text-muted">
          لتعديل بياناتك أو تفضيلات المنصة، استخدم صفحة الإعدادات.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/dashboard/name"
            className="rounded-[6px] border border-line px-4 py-2 text-sm font-bold text-ink"
          >
            تعديل الاسم
          </Link>
          <Link
            href="/dashboard/phone"
            className="rounded-[6px] border border-line px-4 py-2 text-sm font-bold text-ink"
          >
            تعديل الهاتف
          </Link>
          <Link
            href="/dashboard/settings?tab=profile"
            className={buttonStyles("primary", "md")}
          >
            الإعدادات
          </Link>
        </div>
      </div>
    </div>
  );
}
