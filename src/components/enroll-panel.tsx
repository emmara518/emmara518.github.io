"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  CircleCheckBig as CheckCircle2,
  CreditCard,
  LoaderCircle as Loader2,
  Ticket,
  X,
} from "lucide-react";
import { Button, Input, buttonStyles } from "./ui";
import { formatEGP } from "@/lib/format";
import { cn } from "@/lib/utils";

type Quote = {
  priceCents: number;
  discountCents: number;
  totalCents: number;
  balanceCents: number;
  balanceAfterCents: number;
  couponCode: string | null;
  couponError: string | null;
  canAfford: boolean;
};

/**
 * Enrolling spends money from the wallet, so it takes two steps: the button
 * opens a confirmation that names the course and shows the exact total and the
 * balance after, and only the confirm button charges. The price on the button
 * comes from the server (GET .../quote), so a coupon typed in the box changes
 * the number before the student commits, not on the invoice after.
 */
export function EnrollPanel({
  slug,
  courseTitle,
  priceCents,
  owned,
  loggedIn,
}: {
  slug: string;
  courseTitle: string;
  priceCents: number;
  owned: boolean;
  loggedIn: boolean;
}) {
  const router = useRouter();
  const [coupon, setCoupon] = useState("");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);

  // The mount request and the first coupon request can land out of order; only
  // the newest one may set the price, or a slow empty-coupon response overwrites
  // the discounted total the student is looking at.
  const seq = useRef(0);
  const loadQuote = useCallback(
    async (code: string) => {
      if (!loggedIn) return;
      const mine = ++seq.current;
      try {
        const qs = code ? `?coupon=${encodeURIComponent(code)}` : "";
        const res = await fetch(`/api/v1/courses/${slug}/quote${qs}`, { cache: "no-store" });
        const json = await res.json().catch(() => null);
        if (mine !== seq.current) return;
        if (json?.ok) {
          setQuote(json.data as Quote);
          setQuoteError(null);
        } else {
          /* The last quote stays on screen, so say it may be out of date instead
             of showing a price the student cannot trust without any hint. */
          setQuoteError("تعذر تحديث السعر — تحقق من الاتصال وأعد المحاولة");
        }
      } catch {
        /* keep the last known quote; the confirm step re-checks server side */
        if (mine === seq.current) setQuoteError("تعذر تحديث السعر — تحقق من الاتصال وأعد المحاولة");
      }
    },
    [loggedIn, slug],
  );

  useEffect(() => {
    if (!loggedIn) return;
    const handle = setTimeout(() => void loadQuote(coupon.trim()), coupon ? 400 : 0);
    return () => clearTimeout(handle);
  }, [coupon, loadQuote, loggedIn]);

  if (owned) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 rounded-[12px] bg-success/10 px-4 py-4 text-sm font-bold text-success">
          <CheckCircle2 size={17} />
          أنت مشترك في هذا الكورس
        </div>
        <Link href={`/dashboard/courses/${slug}`} className={cn(buttonStyles("primary", "lg"), "w-full")}>
          متابعة التعلم
        </Link>
      </div>
    );
  }

  if (!loggedIn) {
    return (
      <div className="space-y-4">
        {/* The reference shows the same CTA to a visitor; it leads to sign-in. */}
        <Link href={`/login?next=/courses/${slug}`} className={cn(buttonStyles("primary", "lg"), "w-full")}>
          اشترك الآن !
        </Link>
        <p className="text-center text-xs text-muted">الدفع من رصيد المحفظة</p>
      </div>
    );
  }

  async function enroll() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/courses/${slug}/enroll`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ couponCode: coupon.trim() }),
      });
      const json = await res.json();
      if (!json.ok) {
        setError(
          json.error?.code === "INSUFFICIENT_FUNDS"
            ? "رصيد المحفظة مش كفاية. اشحن المحفظة الأول وبعدين ارجع اشترك."
            : json.error?.message ?? "تعذر إتمام الاشتراك — حاول مرة أخرى",
        );
        setOpen(false);
        return;
      }
      router.push(`/dashboard/courses/${slug}?welcome=1`);
      router.refresh();
    } catch {
      setError("مشكلة في الاتصال — حاول مرة أخرى");
    } finally {
      setLoading(false);
    }
  }

  const total = quote?.totalCents ?? priceCents;

  return (
    <div className="space-y-4">
      {/* The CTA comes first: the coupon field sat between the price and the
          button and pushed it 33px below the fold on a phone. */}
      <Button onClick={() => setOpen(true)} disabled={loading} size="lg" className="w-full">
        {loading ? <Loader2 size={17} className="animate-spin" /> : <CreditCard size={17} />}
        اشترك الآن !
      </Button>

      <details className="rounded-[12px] border border-line px-4 py-2">
        <summary className="cursor-pointer text-xs font-semibold text-muted">عندك كوبون خصم؟</summary>
        <div className="relative mt-3">
          <Ticket size={15} className="absolute end-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <Input
            value={coupon}
            onChange={(e) => setCoupon(e.target.value.toUpperCase())}
            placeholder="كوبون الخصم (اختياري)"
            className="pe-10 font-mono uppercase"
            dir="ltr"
            aria-describedby="coupon-note"
          />
        </div>
        <p id="coupon-note" className="mt-2 min-h-5 text-xs font-semibold text-muted" aria-live="polite">
          {quoteError ?? quote?.couponError ?? (quote?.couponCode ? `الكوبون ${quote.couponCode} اتطبق` : "")}
        </p>
      </details>

      {error ? (
        <Link href="/dashboard/wallet" className={cn(buttonStyles("outline", "md"), "w-full")}>
          اشحن المحفظة
        </Link>
      ) : null}
      {error ? (
        <p className="rounded-[12px] bg-danger/10 px-4 py-4 text-center text-xs font-semibold leading-6 text-danger">
          {error}
        </p>
      ) : null}
      <p className="text-center text-xs leading-6 text-muted">
        خصم فوري من رصيد محفظتك · فاتورة إلكترونية تلقائية
      </p>

      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="enroll-confirm-title"
        >
          <div className="w-full max-w-md space-y-4 rounded-[16px] border border-line bg-surface p-6 shadow-lift">
            <div className="flex items-start justify-between gap-4">
              <h2 id="enroll-confirm-title" className="text-[18px] font-bold text-ink">
                تأكيد الاشتراك
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="إغلاق"
                className="grid size-11 place-items-center rounded-[12px] border border-line text-muted hover:text-ink"
              >
                <X size={16} aria-hidden />
              </button>
            </div>

            <p className="text-sm leading-7 text-muted">
              هتشترك في <span className="font-bold text-ink">«{courseTitle}»</span> والفلوس هتتخصم من
              محفظتك فورًا.
            </p>

            <dl className="space-y-2 rounded-[12px] bg-surface2 p-4 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-muted">سعر الكورس</dt>
                <dd className="font-mono tnum">{formatEGP(quote?.priceCents ?? priceCents)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted">الخصم</dt>
                <dd className="font-mono tnum text-success">
                  {quote?.discountCents ? `- ${formatEGP(quote.discountCents)}` : formatEGP(0)}
                </dd>
              </div>
              <div className="flex items-center justify-between border-t border-line pt-2 text-[18px] font-bold">
                <dt>الإجمالي المطلوب</dt>
                <dd className="font-mono tnum text-ink">{formatEGP(total)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted">رصيدك بعد الخصم</dt>
                <dd className={cn("font-mono tnum", quote && quote.balanceAfterCents < 0 ? "text-danger" : "text-ink")}>
                  {quote ? formatEGP(quote.balanceAfterCents) : "—"}
                </dd>
              </div>
            </dl>

            {quote && !quote.canAfford ? (
              <p className="rounded-[12px] bg-danger/10 px-4 py-4 text-xs font-semibold leading-6 text-danger">
                رصيدك مش كفاية (عندك {formatEGP(quote.balanceCents)}). اشحن المحفظة الأول.
              </p>
            ) : null}

            <div className="flex flex-col gap-2 sm:flex-row-reverse">
              <Button
                onClick={enroll}
                disabled={loading || (quote ? !quote.canAfford : false)}
                size="lg"
                className="w-full"
              >
                {loading ? <Loader2 size={17} className="animate-spin" /> : null}
                تأكيد وخصم {formatEGP(total)}
              </Button>
              <Button type="button" variant="outline" size="lg" onClick={() => setOpen(false)} className="w-full">
                إلغاء
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
