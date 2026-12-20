"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { LoaderCircle as Loader2, LogIn, UserPlus } from "lucide-react";
import { Button, Input } from "./ui";
import { Field, PasswordInput } from "./ui-field";
import { ForgotPasswordForm } from "./password-forms";
import { isAdminRole, type Role } from "@/lib/rbac";
import { safeNext } from "@/lib/safe-next";

function ErrorNote({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p className="rounded-[12px] bg-danger/10 px-4 py-4 text-sm font-bold leading-relaxed text-danger">{message}</p>
  );
}

export function LoginForm({ authDisabled = false }: { authDisabled?: boolean }) {
  const [showReset, setShowReset] = useState(false);
  const router = useRouter();
  const search = useSearchParams();
  const next = safeNext(search.get("next"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  async function performLogin(targetEmail: string, targetPass: string, redirectPath?: string) {
    setLoading(true);
    setError(null);
    setEmailError(null);
    setPasswordError(null);
    try {
      const res = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail, password: targetPass }),
      });
      const json = await res.json();
      if (!json.ok) {
        const code = json.error?.code as string | undefined;
        const msg = json.error?.message ?? "تعذر تسجيل الدخول";
        // Map known server codes to the most useful field. Unknown
        // codes still surface in the form-level note.
        if (code === "BAD_CREDENTIALS") {
          /* One line, not three: the review found the same sentence under both
             fields and in the form note. */
          setError("بيانات الدخول غير صحيحة");
        } else if (code === "EMAIL_TAKEN" /* not for login, but kept for future */) {
          setEmailError(msg);
        } else {
          setError(msg);
        }
        return;
      }
      const role = json.data.user.role as Role;
      const safeOverride = safeNext(redirectPath ?? null);
      const target =
        safeOverride ??
        next ??
        (isAdminRole(role) ? "/admin" : role === "parent" ? "/parent" : "/dashboard");
      router.push(target);
      router.refresh();
    } catch {
      setError("مشكلة في الاتصال — حاول مرة أخرى");
    } finally {
      setLoading(false);
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    await performLogin(email, password);
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {authDisabled && (
        <div className="rounded-[12px] border border-brand/30 bg-brand/10 px-4 py-4 text-sm font-semibold leading-relaxed text-brand">
          وضع التطوير: المصادقة معطّلة مؤقتاً — جميع صفحات المنصة تُفتح تلقائياً بصلاحيات مدير النظام.
        </div>
      )}

      <div className="space-y-1">
        <Input
          aria-label="رقم الهاتف"
          dir="ltr"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="01xxxxxxxxx"
          autoComplete="username"
        />
        {emailError ? <p className="text-xs font-semibold text-danger">{emailError}</p> : null}
      </div>
      <div className="space-y-1">
        <PasswordInput
          aria-label="كلمة السر"
          dir="ltr"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          autoComplete="current-password"
        />
        {passwordError ? <p className="text-xs font-semibold text-danger">{passwordError}</p> : null}
      </div>
      <ErrorNote message={error} />
      <Button type="submit" disabled={loading} size="lg" className="w-fit min-w-[261px]">
        {loading ? <Loader2 size={17} className="animate-spin" /> : <LogIn size={17} />}
        تسجيل الدخول
      </Button>

      {/* The reference opens the reset inside the login screen instead of
          sending the student to a separate page. */}
      <p className="pt-2 text-center text-sm">
        <button
          type="button"
          onClick={() => setShowReset((v) => !v)}
          aria-expanded={showReset}
          aria-controls="login-reset-panel"
          className="inline-flex min-h-11 items-center px-2 font-bold text-brand hover:underline"
        >
          هل نسيت كلمة السر؟ اضغط هنا
        </button>
      </p>

      {showReset ? (
        <div id="login-reset-panel" className="rounded-[12px] border border-line bg-surface2/60 p-4">
          <ForgotPasswordForm />
        </div>
      ) : null}

      <p className="pt-2 text-center text-sm text-muted">
        لا يوجد لديك حساب؟{" "}
        <Link href="/register" className="inline-flex min-h-11 items-center font-bold text-brand hover:underline">
          أنشئ حسابك الآن
        </Link>
        <span className="mx-1.5 text-line">|</span>
        <Link href="/register-parent" className="inline-flex min-h-11 items-center font-bold text-[var(--gold-ink)] hover:underline">
          ولي أمر؟ سجّل برقم موبايلك
        </Link>
      </p>
    </form>
  );
}

/**
 * Arabic messages for the browser's own required/pattern checks, so an empty
 * submit answers in words under the field instead of the browser's English
 * bubble. Cleared as soon as the student types.
 */
const arValidity = (message: string) => ({
  onInvalid: (e: React.FormEvent<HTMLInputElement>) => e.currentTarget.setCustomValidity(message),
  onInput: (e: React.FormEvent<HTMLInputElement>) => e.currentTarget.setCustomValidity(""),
});

export function RegisterForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [guardianPhone, setGuardianPhone] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [lastName, setLastName] = useState("");
  const [governorate, setGovernorate] = useState("");
  const [gradeLabel, setGradeLabel] = useState("");
  const [address, setAddress] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, lastName, governorate, gradeLabel, address, email, phone, guardianPhone, password }),
      });
      const json = await res.json();
      if (!json.ok) {
        setError(json.error?.message ?? "تعذر إنشاء الحساب");
        return;
      }
      router.push("/dashboard?welcome=1");
      router.refresh();
    } catch {
      setError("مشكلة في الاتصال — حاول مرة أخرى");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
<Field label="الاسم الأول">
        <Input required {...arValidity("اكتب اسم الطالب")} value={name} onChange={(e) => setName(e.target.value)} placeholder="اسم الطالب" autoComplete="given-name" />
      </Field>
<Field label="الاسم الأخير">
        <Input required {...arValidity("اكتب اسم العائلة")} value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="اسم العائلة" autoComplete="family-name" />
      </Field>
<Field label="رقم الهاتف (اختياري)">
        <Input
          dir="ltr"
          inputMode="numeric"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="01xxxxxxxxx"
          autoComplete="tel"
        />
      </Field>
      <Field label="رقم هاتف ولي الأمر (اختياري — تقدر تضيفه بعدين)">
        <Input
          dir="ltr"
          inputMode="numeric"
          pattern="01[0-9]{9}"
          title="11 رقمًا يبدأ بـ 01"
          {...arValidity("اكتب رقم موبايل صحيح: 11 رقمًا يبدأ بـ 01")}
          value={guardianPhone}
          onChange={(e) => setGuardianPhone(e.target.value)}
          placeholder="01xxxxxxxxx"
          autoComplete="tel"
        />
      </Field>

<Field label="اختر محافظتك">
        <Input value={governorate} onChange={(e) => setGovernorate(e.target.value)} placeholder="مثال: المنوفية" />
      </Field>
<Field label="اختر الصف الدراسي">
        <Input value={gradeLabel} onChange={(e) => setGradeLabel(e.target.value)} placeholder="مثال: الصف الأول الثانوي" />
      </Field>
<Field label="العنوان بالتفصيل">
        <Input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="الشارع، المدينة" autoComplete="street-address" />
      </Field>
<Field label="البريد الإلكتروني">
        <Input
          type="email"
          dir="ltr"
          required
          {...arValidity("اكتب بريد إلكتروني صحيح")}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          autoComplete="email"
        />
      </Field>
      <Field label="كلمة السر">
        <PasswordInput
          dir="ltr"
          required
          minLength={8}
          {...arValidity("كلمة السر 8 أحرف على الأقل")}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          autoComplete="new-password"
        />
      </Field>
      <Field label="تأكيد كلمة السر">
        <PasswordInput
          dir="ltr"
          required
          minLength={8}
          {...arValidity("أكد كلمة السر (8 أحرف على الأقل)")}
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="••••••••"
          autoComplete="new-password"
        />
      </Field>
      <ErrorNote message={error} />
      <Button
        type="submit"
        disabled={loading || (confirmPassword.length > 0 && confirmPassword !== password)}
        size="lg"
        className="w-fit min-w-[261px]"
      >
        {loading ? <Loader2 size={17} className="animate-spin" /> : <UserPlus size={17} />}
        انشئ الحساب !
      </Button>
      <p className="pt-2 text-center text-sm text-muted">
        يوجد لديك حساب بالفعل؟{" "}
        <Link href="/login" className="inline-flex min-h-11 items-center font-bold text-brand hover:underline">
          ادخل إلى حسابك الآن !
        </Link>
      </p>
    </form>
  );
}

export function ParentRegisterForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/auth/register-parent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone, password, inviteCode }),
      });
      const json = await res.json();
      if (!json.ok) {
        setError(json.error?.message ?? "تعذر إنشاء الحساب");
        return;
      }
      router.push("/parent");
      router.refresh();
    } catch {
      setError("مشكلة في الاتصال — حاول مرة أخرى");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="rounded-[12px] bg-[var(--gold-soft)] px-4 py-4 text-sm font-bold leading-relaxed text-[var(--gold-ink)]">
        محتاج رقم الموبايل اللي سجّله ابنك وكود الدعوة اللي بيظهر له في «الإعدادات ← كود ربط ولي الأمر». الرقم لوحده مش كفاية.
      </div>
      <Field label="اسم ولي الأمر">
        <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="الاسم بالكامل" autoComplete="name" />
      </Field>
      <Field label="رقم هاتفك" hint="نفس الرقم الذي سجّله ابنك — 11 رقمًا يبدأ بـ 01">
        <Input
          dir="ltr"
          inputMode="numeric"
          required
          pattern="01[0-9]{9}"
          title="11 رقمًا يبدأ بـ 01"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="01xxxxxxxxx"
          autoComplete="tel"
        />
      </Field>
      <Field label="كود الدعوة" hint="٦ أرقام من إعدادات حساب ابنك — يقدر يجدده في أي وقت">
        <Input
          dir="ltr"
          inputMode="numeric"
          required
          pattern="[0-9]{6}"
          maxLength={6}
          title="6 أرقام"
          value={inviteCode}
          onChange={(e) => setInviteCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          placeholder="123456"
          autoComplete="one-time-code"
        />
      </Field>
      <Field label="كلمة المرور" hint="8 أحرف على الأقل — ستدخل بها لاحقًا برقم موبايلك">
        <PasswordInput
          dir="ltr"
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          autoComplete="new-password"
        />
      </Field>
      <ErrorNote message={error} />
      <Button type="submit" disabled={loading} size="lg" variant="gold" className="w-fit min-w-[261px]">
        {loading ? <Loader2 size={17} className="animate-spin" /> : <UserPlus size={17} />}
        ابدأ المتابعة
      </Button>
      <p className="pt-2 text-center text-sm text-muted">
        لديك حساب بالفعل؟{" "}
        <Link href="/login" className="inline-flex min-h-11 items-center px-2 font-bold text-brand hover:underline">
          سجّل الدخول برقم موبايلك
        </Link>
      </p>
    </form>
  );
}
