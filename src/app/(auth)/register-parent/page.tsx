export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { ParentRegisterForm } from "@/components/auth-forms";
import { AuthShell } from "@/components/auth-shell";

export const metadata: Metadata = { title: "حساب ولي الأمر" };

export default function ParentRegisterPage() {
  return (
    <AuthShell
      title="لوحة متابعة ولي الأمر"
      sub="تابع دروس ابنك ونتائج الامتحانات ومشاهدات الفيديوهات في مكان واحد. اهتمامك جزء من نجاحه."
    >
      <ParentRegisterForm />
    </AuthShell>
  );
}

