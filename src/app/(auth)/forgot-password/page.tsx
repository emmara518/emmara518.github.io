export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { AuthShell } from "@/components/auth-shell";
import { ForgotPasswordForm } from "@/components/password-forms";

export const metadata: Metadata = { title: "استعادة كلمة السر" };

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      title="استعادة كلمة السر"
      sub="اكتب إيميلك أو رقم موبايلك، والمستر هيراجع الطلب ويديك كلمة سر مؤقتة."
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
