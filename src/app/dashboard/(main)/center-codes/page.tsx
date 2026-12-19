export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { isAdminRole } from "@/lib/rbac";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "محاضرات و اكواد السنتر" };

/** Reference screen. Nothing in our schema records centre lectures or the
 *  codes handed out with them, so the screen renders its empty state. */
export default async function CenterCodesPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/dashboard/center-codes");
  if (isAdminRole(user.role)) redirect("/admin");

  return (
    <div className="space-y-5 pb-12">
      <PageHeader
        title="محاضرات و اكواد السنتر"
        subtitle="الاكواد اللي بتتاخد من السنتر لتشغيل المحاضرات."
        overline="السنتر"
      />
      <p className="rounded-[6px] border border-dashed border-sr-line bg-sr-panel px-6 py-12 text-center text-sm text-sr-muted">
        لسه مفيش اكواد مسجّلة على حسابك.
      </p>
    </div>
  );
}
