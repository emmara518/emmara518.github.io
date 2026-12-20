"use client";

import { useCallback, useEffect, useState } from "react";
import { KeyRound, Loader2, RefreshCw, Send } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";

type ResetRequest = {
  id: string;
  identifier: string;
  status: string;
  studentName: string | null;
  studentEmail: string | null;
  createdAt: string;
  tempExpiresAt: string | null;
  deliveredAt: string | null;
};

/**
 * «طلبات إعادة التعيين» — the admin half of password recovery.
 *
 * The project has no mail sender, so a student's request lands here and an admin
 * hands over a temporary password by phone. The password is shown once, in this
 * card, and never stored in plain text.
 */
export function PasswordRequestsCard() {
  const [rows, setRows] = useState<ResetRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [issued, setIssued] = useState<{ id: string; password: string; email: string | null } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/admin/password-requests", { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (res.ok) setRows(json?.data?.requests ?? []);
      else setError(json?.error?.message ?? "تعذر تحميل الطلبات");
    } catch {
      setError("مشكلة في الاتصال");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function act(id: string, action: "issue" | "delivered") {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/v1/admin/password-requests/${id}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setError(json?.error?.message ?? "تعذر تنفيذ الطلب");
        return;
      }
      if (action === "issue") {
        setIssued({ id, password: json?.data?.tempPassword ?? "", email: json?.data?.email ?? null });
      }
      await load();
    } catch {
      setError("مشكلة في الاتصال");
    } finally {
      setBusyId(null);
    }
  }

  const pending = rows.filter((r) => r.status === "pending");
  const others = rows.filter((r) => r.status !== "pending");

  /* Nothing pending is not a card: a full 130px panel saying "nothing here"
     took the most valuable space on the screen. One quiet line instead. */
  if (!loading && !error && !issued && pending.length === 0) {
    return (
      <div className="flex items-center gap-2 rounded-[12px] border border-line bg-surface px-4 py-2 text-xs text-muted">
        <KeyRound size={13} className="text-brand" />
        <span className="font-semibold text-ink">طلبات إعادة التعيين</span>
        <span aria-hidden>·</span>
        <span>مفيش طلبات معلّقة</span>
        <button
          type="button"
          onClick={() => void load()}
          aria-label="تحديث طلبات إعادة التعيين"
          className="ms-auto grid size-8 cursor-pointer place-items-center rounded-[12px] text-muted transition-colors hover:bg-surface2 hover:text-ink"
        >
          <RefreshCw size={13} />
        </button>
      </div>
    );
  }

  return (
    <Card className="space-y-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="inline-flex items-center gap-2 text-[18px] font-bold text-ink">
            <KeyRound size={16} /> طلبات إعادة تعيين كلمة السر
          </h2>
          <p className="mt-1 text-xs text-muted">
            مفيش بريد إلكتروني في المنصة — الطالب بيطلب، وإنت بتديله كلمة سر مؤقتة، وبيغيّرها أول ما يدخل.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={pending.length > 0 ? "brand" : "outline"}>{pending.length} معلّق</Badge>
          <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
            {loading ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />} تحديث
          </Button>
        </div>
      </div>

      {error ? (
        <p role="alert" className="rounded-[12px] bg-danger/10 px-4 py-4 text-sm font-semibold text-danger">
          {error}
        </p>
      ) : null}

      {issued ? (
        <div role="status" className="space-y-1 rounded-[12px] bg-[var(--gold-soft)] px-4 py-4 text-sm text-[var(--gold-ink)]">
          <p className="font-bold">كلمة السر المؤقتة: <span className="font-mono">{issued.password}</span></p>
          <p className="text-xs">تظهر مرة واحدة بس. سلّمها للطالب، وهو هيتجبر يغيّرها أول دخول.</p>
        </div>
      ) : null}

      {pending.length === 0 && !loading ? (
        <p className="text-sm text-muted">مفيش طلبات معلّقة دلوقتي.</p>
      ) : (
        <ul className="space-y-2">
          {pending.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-line bg-surface2/40 p-4">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-ink">{r.studentName ?? "حساب غير مطابق"}</p>
                <p className="truncate font-mono text-xs text-muted">{r.studentEmail ?? r.identifier}</p>
              </div>
              <Button size="sm" disabled={busyId === r.id || !r.studentName} onClick={() => void act(r.id, "issue")}>
                {busyId === r.id ? <Loader2 size={14} className="animate-spin" /> : <KeyRound size={14} />} كلمة سر مؤقتة
              </Button>
            </li>
          ))}
        </ul>
      )}

      {others.length > 0 ? (
        <details className="text-xs text-muted">
          <summary className="cursor-pointer font-bold">طلبات تم تنفيذها ({others.length})</summary>
          <ul className="mt-2 space-y-1">
            {others.slice(0, 10).map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-line/60 px-4 py-2">
                <span className="truncate">
                  {r.studentEmail ?? r.identifier} — {r.status}
                </span>
                {r.status === "issued" ? (
                  <Button size="sm" variant="outline" disabled={busyId === r.id} onClick={() => void act(r.id, "delivered")}>
                    {busyId === r.id ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />} تم التسليم
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </Card>
  );
}
