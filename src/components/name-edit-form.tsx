"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BadgeCheck, LoaderCircle as Loader2 } from "lucide-react";
import { Button, Input } from "./ui";

/**
 * «تعديل الاسم» — the reference's own screen: first name, last name, and a
 * «تعديل الاسم» button. We store one name field, so the two inputs are split
 * and joined on save; the screen says the account shows the joined name.
 */
export function NameEditForm({ currentName }: { currentName: string }) {
  const router = useRouter();
  const parts = currentName.trim().split(/\s+/);
  const [first, setFirst] = useState(parts[0] ?? "");
  const [last, setLast] = useState(parts.slice(1).join(" "));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  async function save() {
    const name = `${first.trim()} ${last.trim()}`.trim();
    if (name.length < 3) {
      setError("اكتب الاسم الأول و الثاني");
      return;
    }
    setBusy(true);
    setError(null);
    setSaved(null);
    try {
      const res = await fetch("/api/v1/me/profile", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        setError(json?.error?.message ?? "تعذر حفظ الاسم، حاول تاني");
        return;
      }
      setSaved(json?.data?.profile?.name ?? name);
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
      <p className="text-sm text-sr-muted">عدل الاسم الأول و الثاني للحساب الخاص بك</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="first-name" className="block text-sm font-bold text-sr-ink">
            الاسم الأول
          </label>
          <Input
            id="first-name"
            value={first}
            onChange={(e) => {
              setFirst(e.target.value);
              setError(null);
              setSaved(null);
            }}
            aria-invalid={error ? true : undefined}
            className={saved ? "border-success focus:border-success" : ""}
          />
        </div>
        <div className="space-y-2">
          <label htmlFor="last-name" className="block text-sm font-bold text-sr-ink">
            الاسم الأخير
          </label>
          <Input
            id="last-name"
            value={last}
            onChange={(e) => {
              setLast(e.target.value);
              setError(null);
              setSaved(null);
            }}
            aria-invalid={error ? true : undefined}
            className={saved ? "border-success focus:border-success" : ""}
          />
        </div>
      </div>

      <Button onClick={() => void save()} disabled={busy} className="h-[44px] px-4">
        {busy ? <Loader2 size={15} className="animate-spin" /> : <BadgeCheck size={15} />}
        تعديل الاسم
      </Button>

      {error ? (
        <p role="alert" className="text-sm font-bold text-danger">
          {error}
        </p>
      ) : null}

      {saved ? (
        <p className="flex items-center gap-2 rounded-[6px] border border-success/30 bg-success/10 px-3.5 py-2.5 text-sm text-success">
          <BadgeCheck size={16} className="shrink-0" />
          الاسم بقى: {saved}
        </p>
      ) : null}
    </div>
  );
}
