export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { RegisterForm } from "@/components/auth-forms";
import { AuthShell } from "@/components/auth-shell";

export const metadata: Metadata = { title: "إنشاء حساب" };

export default function RegisterPage() {
  return (
    <AuthShell
      title="أنشئ حسابك الآن"
      sub="ادخل بياناتك بشكل صحيح للحصول علي افضل تجربة داخل الموقع"
    >
      <RegisterForm />
    </AuthShell>
  );
}

