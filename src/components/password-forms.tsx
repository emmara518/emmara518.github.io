"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { Button, Input } from "@/components/ui";
import { Field } from "@/components/ui-field";

/**
 * No email provider is configured in this project, so "forgot password" does not
 * mail a link: it files a request an admin can action. The wording never says
 * whether the address has an account.
 */
export function ForgotPasswordForm() {
  const [identifier, setIdentifier] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    /* The button used to be disabled until four characters were typed, with no
       word about why: pressing it did nothing at all — no request, no message —
       which read as a dead form. It stays pressable and answers in words. */
    if (identifier.trim().length < 4) {
      setError("اكتب الإيميل أو رقم الموبايل الأول (٤ حروف على الأقل)");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/v1/auth/forgot-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ identifier }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setError(json?.error?.message ?? "تعذر إرسال الطلب — جرّب تاني");
        return;
      }
      setSent(true);
    } catch {
      setError("مشكلة في الاتصال — جرّب تاني");
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="space-y-4 text-center">
        <p role="status" className="rounded-[12px] bg-[var(--brand-soft)] px-4 py-4 text-sm font-bold text-brand">
          طلبك وصل — المستر هيراجعه ويديك كلمة سر مؤقتة.
        </p>
        <p className="text-xs leading-6 text-muted">
          لو عندك حساب علي المنصة، هتقدر تدخل بكلمة السر المؤقتة اللي هتوصلك، وبعدها هتغيّرها فورًا.
        </p>
        <Link href="/login" className="inline-block text-sm font-bold text-brand hover:underline">
          رجوع لتسجيل الدخول
        </Link>
      </div>
    );
  }

  return (
    /* noValidate: the field is `required`, so the browser's own check fired
       first and showed its English bubble ("Please fill out this field") — the
       form's submit never ran, which is why a press produced no request and no
       message at all. Our Arabic message answers instead. */
    <form onSubmit={submit} noValidate className="space-y-4">
      <Field label="الإيميل أو رقم الموبايل">
        <Input
          id="forgot-identifier"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          placeholder="name@example.com أو 01xxxxxxxxx"
          autoComplete="username"
          required
        />
      </Field>
      {error ? (
        <p role="alert" className="rounded-[12px] bg-danger/10 px-4 py-4 text-sm font-semibold text-danger">
          {error}
        </p>
      ) : null}
      <Button type="submit" size="lg" className="w-full" disabled={busy}>
        {busy ? <Loader2 size={16} className="animate-spin" /> : null} ابعت طلب الاستعادة
      </Button>
      <p className="text-center text-xs leading-6 text-muted">
        مفيش بريد إلكتروني في المنصة دلوقتي — الطلب بيروح للمستر مباشرة، وهو اللي يديك كلمة السر المؤقتة.
      </p>
    </form>
  );
}

export function ResetPasswordForm({ temporary = false }: { temporary?: boolean }) {
  const router = useRouter();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (next.length < 8) {
      setError("كلمة السر الجديدة لازم ٨ حروف على الأقل");
      return;
    }
    if (next !== confirm) {
      setError("كلمتا السر مش متطابقتين");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/v1/me/password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ currentPassword: current, newPassword: next }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setError(json?.error?.message ?? "تعذر تغيير كلمة السر");
        return;
      }
      setDone(true);
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("مشكلة في الاتصال — جرّب تاني");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {temporary ? (
        <p className="rounded-[12px] bg-[var(--gold-soft)] px-4 py-4 text-sm font-bold text-[var(--gold-ink)]">
          إنت داخل بكلمة سر مؤقتة — لازم تغيّرها قبل أي حاجة تانية.
        </p>
      ) : null}
      <Field label="كلمة السر الحالية (أو المؤقتة)">
        <Input
          id="reset-current"
          type="password"
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
          autoComplete="current-password"
          required
        />
      </Field>
      <Field label="كلمة السر الجديدة">
        <Input
          id="reset-new"
          type="password"
          value={next}
          onChange={(e) => setNext(e.target.value)}
          autoComplete="new-password"
          minLength={8}
          required
        />
      </Field>
      <Field label="تأكيد كلمة السر الجديدة">
        <Input
          id="reset-confirm"
          type="password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          autoComplete="new-password"
          minLength={8}
          required
        />
      </Field>
      {error ? (
        <p role="alert" className="rounded-[12px] bg-danger/10 px-4 py-4 text-sm font-semibold text-danger">
          {error}
        </p>
      ) : null}
      {done ? (
        <p role="status" className="rounded-[12px] bg-success/10 px-4 py-4 text-sm font-semibold text-success">
          تم تغيير كلمة السر — جاري تحويلك للوحة.
        </p>
      ) : null}
      <Button type="submit" size="lg" className="w-full" disabled={busy}>
        {busy ? <Loader2 size={16} className="animate-spin" /> : null} احفظ كلمة السر الجديدة
      </Button>
    </form>
  );
}
