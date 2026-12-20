"use client";

import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * «تحميل ملف اكسيل» — fetches the workbook for the table on this screen and
 * hands it to the browser as a real .xlsx download. The button reports its own
 * state, so a failed export says so instead of looking like it worked.
 */
export function ExcelDownload({
  type,
  className,
}: {
  type: "invoices" | "exams" | "activity" | "subscriptions";
  className?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function download() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/me/export?type=${type}`);
      if (!res.ok) {
        setError("التصدير مش متاح دلوقتي — جرّب تاني");
        return;
      }
      const blob = await res.blob();
      const disposition = res.headers.get("content-disposition") ?? "";
      const match = /filename\*=UTF-8''([^;]+)/.exec(disposition);
      const name = match ? decodeURIComponent(match[1]) : `${type}.xlsx`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setError("مشكلة في الاتصال — جرّب تاني");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={cn("flex flex-col items-end gap-2", className)}>
      <button
        type="button"
        onClick={download}
        disabled={busy}
        className="excel-download-btn inline-flex min-h-10 items-center gap-2 rounded-[6px] border border-[#cbd5e1] bg-white px-4 text-sm font-bold text-sr-ink transition-colors hover:border-sr-primary hover:text-sr-primary disabled:opacity-60"
      >
        {busy ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
        تحميل ملف اكسيل
      </button>
      {error ? (
        <p role="alert" className="text-xs font-semibold text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
