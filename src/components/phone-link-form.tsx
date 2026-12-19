"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BadgeCheck, LoaderCircle as Loader2, Phone } from "lucide-react";
import { Button, Input } from "./ui";

/**
 * «تعديل الهاتف» — the reference has its own screen for the phone number with
 * a «ربط رقم الهاتف» button. We have no SMS/OTP route, so the number is saved
 * as the account phone and the screen says plainly that it is not verified by a
 * code yet. Nothing here claims a verification that did not happen.
 */
export function PhoneLinkForm({ currentPhone }: { currentPhone: string | null }) {
  const router = useRouter();
  const [phone, setPhone] = useState(currentPhone ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  async function save() {
    if (phone.trim().length < 8) {
      setError("اكتب رقم هاتف صحيح");
      return;
    }
    setBusy(true);
    setError(null);
    setSaved(null);
    try {
      const res = await fetch("/api/v1/me/profile", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        // The endpoint takes any single field; the phone is the only one here.
        body: JSON.stringify({ phone }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        setError(json?.error?.message ?? "تعذر حفظ الرقم، حاول تاني");
        return;
      }
      setSaved(json?.data?.profile?.phone ?? phone);
      // Drop focus so the brand focus ring cannot read as a red error next to
      // the green success line.
      (document.activeElement as HTMLElement | null)?.blur();
      router.refresh();
    } catch {
      setError("تعذر الاتصال بالسيرفر، حاول تاني");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4 rounded-[6px] border border-sr-line bg-sr-panel p-5">
      <div className="flex items-center gap-2 text-sm text-sr-muted">
        <Phone size={15} className="text-sr-primary" />
        <span>رقم الهاتف الحالي:</span>
        <span className="font-mono font-bold text-sr-ink" dir="ltr">
          {currentPhone || "مش مسجّل"}
        </span>
      </div>

      <div className="space-y-2">
        <label htmlFor="link-phone" className="block text-sm font-bold text-sr-ink">
          اكتب رقم الهاتف الخاص بك !
        </label>
        <div className="flex gap-2">
          <Input
            id="link-phone"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value.replace(/[^\d+]/g, "").slice(0, 15));
              setError(null);
              setSaved(null);
            }}
            inputMode="tel"
            dir="ltr"
            placeholder="01xxxxxxxxx"
            aria-label="رقم الهاتف"
            autoComplete="tel"
            aria-invalid={error ? true : undefined}
            className={`min-w-0 flex-1 ${saved ? "border-success focus:border-success" : ""}`}
          />
          <Button
            onClick={() => void save()}
            disabled={busy}
            className="h-[44px] shrink-0 px-4"
          >
            {busy ? <Loader2 size={15} className="animate-spin" /> : <BadgeCheck size={15} />}
            ربط رقم الهاتف
          </Button>
        </div>
      </div>

      {error ? (
        <p role="alert" className="text-sm font-bold text-danger">
          {error}
        </p>
      ) : null}

      {saved ? (
        <p className="flex items-center gap-2 rounded-[6px] border border-success/30 bg-success/10 px-3.5 py-2.5 text-sm text-success">
          <BadgeCheck size={16} className="shrink-0" />
          الرقم اتسجل على حسابك: <span dir="ltr" className="font-mono">{saved}</span>
        </p>
      ) : null}

      <p className="rounded-[6px] border border-dashed border-sr-line px-3.5 py-2.5 text-xs leading-6 text-sr-muted">
        التحقق بكود SMS لسه مش مفعّل عندنا. الرقم بيتحفظ كرقم الحساب فورًا ومن غير تحقق آلي — لما نفعّل التحقق، الرقم ده
        هيتطلب تأكيد قبل ما يتعتمد.
      </p>
    </div>
  );
}
