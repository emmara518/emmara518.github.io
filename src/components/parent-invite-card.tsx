"use client";

import { useState } from "react";
import { Copy, RefreshCw, ShieldCheck, Phone } from "lucide-react";
import { Button, Card, Input } from "@/components/ui";

/**
 * The student's parent-link invite code. It is derived on the server from the
 * student id and a rotating version, so a shared code can be cancelled at any
 * time — and the number alone no longer opens a parent account.
 */
export function ParentInviteCard({ initialCode }: { initialCode: string }) {
  const [code, setCode] = useState(initialCode);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function regenerate() {
    setBusy(true);
    setNote(null);
    try {
      const res = await fetch("/api/v1/me/parent-invite", { method: "POST" });
      const json = await res.json();
      if (!json.ok) {
        setNote(json.error?.message ?? "تعذر تجديد الكود");
        return;
      }
      setCode(json.data.code);
      setNote("اتعمل كود جديد — أي كود قديم بطَل.");
    } catch {
      setNote("مشكلة في الاتصال — حاول مرة أخرى");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="space-y-4 p-6">
      <h2 className="inline-flex items-center gap-2 text-[18px] font-bold text-ink">
        <ShieldCheck size={17} className="text-brand" aria-hidden />
        كود ربط ولي الأمر
      </h2>
      <p className="text-sm leading-7 text-muted">
        ولي أمرك يحتاج الرقم اللي سجّلته وقت التسجيل + الكود ده عشان يفتح حساب ولي أمر ويشوف درجاتك.
        متبعتش الكود لحد غير والدك أو والدتك.
      </p>
      <p className="text-xs leading-6 text-muted">
        إزاي: اضغط «انسخ»، وابعت الكود لولي أمرك، وهو يفتح صفحة «ولي أمر؟ سجّل برقم موبايلك» ويكتب رقمه + الكود.
        لو الكود اتشارك بالغلط، اضغط «جدّد الكود» — القديم بيبطَل فورًا.
      </p>
      <div className="flex flex-wrap items-center gap-4">
        <output
          className="font-mono text-2xl font-bold tracking-[0.35em] text-ink tnum"
          aria-label="كود الدعوة الحالي"
        >
          {code}
        </output>
        <Button type="button" variant="outline" onClick={regenerate} disabled={busy} aria-busy={busy}>
          {busy ? <RefreshCw size={15} className="animate-spin" aria-hidden /> : <RefreshCw size={15} aria-hidden />}
          جدّد الكود
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            void navigator.clipboard?.writeText(code);
            setNote("اتنسخ.");
          }}
        >
          <Copy size={15} aria-hidden />
          انسخ
        </Button>
      </div>
      <p aria-live="polite" className="min-h-5 text-sm font-bold text-brand">
        {note ?? ""}
      </p>
    </Card>
  );
}

/**
 * The guardian's mobile number, editable at any time.
 *
 * The register form makes it optional, so a student who skipped it could never
 * hand their parent access: the parent-link code only matches a guardian phone
 * stored on the student. This card is that missing door.
 */
export function GuardianPhoneCard({ initialPhone }: { initialPhone: string }) {
  const [phone, setPhone] = useState(initialPhone);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setNote(null); setErr(null);
    try {
      const res = await fetch("/api/v1/me/profile", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ guardianPhone: phone.trim() }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setErr(json?.error?.message ?? "تعذر الحفظ");
        return;
      }
      setNote(phone.trim() ? "اتحفظ — ولي أمرك يقدر يسجّل بالرقم ده + الكود فوق." : "اتشال الرقم — مفيش ولي أمر هيتلاقى بالحساب.");
    } catch {
      setErr("مشكلة في الاتصال — حاول مرة أخرى");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="space-y-4 p-6">
      <h2 className="inline-flex items-center gap-2 text-[18px] font-bold text-ink">
        <Phone size={17} className="text-brand" aria-hidden />
        رقم ولي الأمر
      </h2>
      <p className="text-xs leading-6 text-muted">
        الرقم اللي ولي أمرك هيسجّل بيه. تقدر تضيفه أو تغيّره في أي وقت — من غير ما تحتاج تعمل حساب جديد.
      </p>
      <form onSubmit={save} className="flex flex-wrap items-end gap-2">
        <label className="flex-1">
          <span className="mb-1 block text-xs font-bold text-muted">رقم موبايل ولي الأمر</span>
          <Input
            dir="ltr"
            inputMode="numeric"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="01xxxxxxxxx"
            pattern="01[0-9]{9}"
            title="11 رقمًا يبدأ بـ 01"
            aria-label="رقم موبايل ولي الأمر"
          />
        </label>
        <Button type="submit" variant="primary" disabled={busy} aria-busy={busy}>
          {busy ? "بيحفظ…" : "حفظ الرقم"}
        </Button>
      </form>
      <p aria-live="polite" className="min-h-5 text-sm font-bold">
        {err ? <span className="text-danger">{err}</span> : <span className="text-brand">{note ?? ""}</span>}
      </p>
    </Card>
  );
}
