export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { isAdminRole } from "@/lib/rbac";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "نتائج الواجب" };

/** Reference screen. Assignment results are not graded in our platform yet,
 *  so the list is empty rather than invented. */
export default async function AssignmentResultsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/dashboard/assignments");
  if (isAdminRole(user.role)) redirect("/admin");

  return (
    <div className="space-y-5 pb-12">
      <PageHeader title="نتائج الواجب" subtitle="درجات الواجبات اللي سلّمتها." overline="الواجبات" />
      <p className="rounded-[6px] border border-dashed border-sr-line bg-sr-panel px-6 py-12 text-center text-sm text-sr-muted">
        لسه مفيش واجبات متصححة.
      </p>
    </div>
  );
}
