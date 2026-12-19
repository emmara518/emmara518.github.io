"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BadgeCheck, LoaderCircle as Loader2 } from "lucide-react";
import { Button, Input } from "./ui";

/**
 * The centre card code form — the reference's own field on
 * «محاضرات و اكواد السنتر»: an 11-digit code from the card opens the course the
 * centre paid for. The message under the field is the reference's wording.
 */
export function CenterCodeForm() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ courseTitle: string; courseSlug: string } | null>(null);

  async function submit() {
    /* The button stays solid in its default state: a faded primary reads as a
       broken control. An incomplete code is answered with the message instead
       of a disabled button. */
    if (code.length !== 11) {
      setError("اكتب الكود المكون من ١١ رقم");
      return;
    }
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      const res = await fetch("/api/v1/me/center-codes", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        setError(json?.error?.message ?? "تعذر تفعيل الكود، حاول تاني");
        return;
      }
      setDone(json.data);
      setCode("");
      (document.activeElement as HTMLElement | null)?.blur();
      router.refresh();
    } catch {
      setError("تعذر الاتصال بالسيرفر، حاول تاني");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 rounded-[6px] border border-sr-line bg-sr-panel p-5">
      {/* The reference's own two lines, verbatim. */}
      <p className="text-sm font-bold text-sr-ink">لو كانت طالب سنتر :</p>
      <p className="text-sm text-sr-muted">
        اكتب الكود المكون من ١١ رقم على كارت السنتر بتاعك هنا عشان تتفتح ليك باقي محاضرات السنتر بتاعتك
      </p>
      <label htmlFor="center-code" className="block text-sm font-bold text-sr-ink">
        كود السنتر الخاص بك
      </label>
      <div className="flex gap-2">
        <Input
          id="center-code"
          value={code}
          onChange={(e) => {
            setCode(e.target.value.replace(/\D/g, "").slice(0, 11));
            setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && code.length === 11 && !busy) void submit();
          }}
          inputMode="numeric"
          dir="ltr"
          placeholder="00000000000"
          aria-label="كود السنتر"
          autoComplete="off"
          maxLength={11}
          aria-invalid={error ? true : undefined}
          className={`min-w-0 flex-1 font-mono tracking-widest ${done ? "border-success focus:border-success" : ""}`}
        />
        {/* No colour override here on purpose: the reference's centre-code
            button was not measured, so this stays the app's own button instead
            of a guessed blue that the component would override anyway. */}
        <Button
          onClick={() => void submit()}
          disabled={busy}
          className="h-[44px] shrink-0 px-4"
        >
          {busy ? <Loader2 size={15} className="animate-spin" /> : <BadgeCheck size={15} />}
          ربط الكود بالاكونت بتاعك
        </Button>
      </div>

      {error ? (
        <p role="alert" className="text-sm font-bold text-danger">
          {error}
        </p>
      ) : null}

      {done ? (
        <p className="flex items-center gap-2 rounded-[6px] border border-success/30 bg-success/10 px-3.5 py-2.5 text-sm text-success">
          <BadgeCheck size={16} className="shrink-0" />
          اتفتح لك كورس «{done.courseTitle}» — تقدر تبدأ من كورساتي.
        </p>
      ) : null}
    </div>
  );
}
