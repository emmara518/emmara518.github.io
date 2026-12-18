export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { AuthShell } from "@/components/auth-shell";
import { ResetPasswordForm } from "@/components/password-forms";

export const metadata: Metadata = { title: "تغيير كلمة السر" };

/**
 * The screen a temporary password forces you onto. It lives outside /dashboard
 * so the dashboard guard can send you here without a redirect loop.
 */
export default async function ResetPasswordPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/reset-password");

  return (
    <AuthShell
      title="اختر كلمة سر جديدة"
      sub="حسابك شغّال بكلمة سر مؤقتة. غيّرها دلوقتي وكمّل عادي."
    >
      <ResetPasswordForm temporary={Boolean(user.mustChangePassword)} />
    </AuthShell>
  );
}
