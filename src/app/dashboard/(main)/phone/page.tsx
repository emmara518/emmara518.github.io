export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { isAdminRole } from "@/lib/rbac";
import { getOwnProfile } from "@/lib/services/account.service";
import { PageHeader } from "@/components/page-header";
import { PhoneLinkForm } from "@/components/phone-link-form";

export const metadata: Metadata = { title: "تعديل الهاتف" };

/**
 * «تعديل الهاتف» — the reference's own screen for the phone number: the number
 * you have now, a field, and «ربط رقم الهاتف». It saves the account phone; SMS
 * verification is not wired yet and the screen says so in words.
 */
export default async function PhonePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/dashboard/phone");
  if (isAdminRole(user.role)) redirect("/admin");

  const profile = await getOwnProfile(user.id);

  return (
    <div className="space-y-5 pb-12">
      <PageHeader title="تعديل الهاتف" overline="حسابي" />
      <PhoneLinkForm currentPhone={profile.phone ?? null} />
    </div>
  );
}
