export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { isAdminRole } from "@/lib/rbac";
import { getOwnProfile } from "@/lib/services/account.service";
import { PageHeader } from "@/components/page-header";
import { NameEditForm } from "@/components/name-edit-form";

export const metadata: Metadata = { title: "تعديل الاسم" };

/** «تعديل الاسم» — the reference's own screen for the account name. */
export default async function NamePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/dashboard/name");
  if (isAdminRole(user.role)) redirect("/admin");

  const profile = await getOwnProfile(user.id);

  return (
    <div className="space-y-5 pb-12">
      <PageHeader title="تعديل الاسم" overline="حسابي" />
      <NameEditForm currentName={profile.name} />
    </div>
  );
}
