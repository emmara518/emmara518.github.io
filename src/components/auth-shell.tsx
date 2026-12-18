import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";

/**
 * Auth layout in the reference's language: a soft page, one white card with the
 * brand's rounded corners and shadow, a crimson panel beside it carrying the
 * logo and the platform's line. The form keeps its own components; the panel
 * only re-points --brand to the reference crimson so buttons and focus rings
 * inside the card match the rest of the public site.
 */
export function AuthShell({
  title,
  sub,
  children,
}: {
  title: string;
  sub: string;
  children: ReactNode;
}) {
  const crimson = {
    "--brand": "var(--sr-primary)",
    "--brand-strong": "#BE123C",
    "--brand-ink": "#BE123C",
    "--brand-soft": "rgba(225,29,72,0.10)",
  } as CSSProperties;

  return (
    <main className="site-ref flex min-h-[calc(100vh-5rem)] items-center pt-20">
      <div className="mx-auto grid w-full max-w-[1100px] items-stretch gap-6 px-4 py-10 sm:px-8 lg:grid-cols-[1fr_460px]">
        {/* brand panel */}
        <div className="relative hidden overflow-hidden rounded-[1.3rem] bg-gradient-to-l from-sr-primary to-[#F43F5E] p-10 text-white lg:flex lg:flex-col lg:justify-between">
          <Link href="/" aria-label="دروس ماث" className="inline-flex items-center gap-3">
            <span className="rounded-xl bg-white/95 px-3 py-2">
              <Image src="/brand/logo.svg" alt="دروس ماث" width={104} height={40} className="h-9 w-auto" />
            </span>
          </Link>

          <div className="space-y-5">
            <p className="font-sr-display text-3xl font-bold leading-snug">
              «المسألة الصعبة ما هي إلا خطوات صغيرة مرتبة صح.»
            </p>
            <div className="h-1 w-24 rounded-full bg-white/70" aria-hidden />
            <p className="text-sm text-white/90">فلسفة دروس ماث في التعليم</p>
          </div>

          <div className="flex gap-5 text-sm text-white/85">
            <span>∫ تعلّم</span>
            <span>Σ تدرّب</span>
            <span>π أتقن</span>
          </div>
        </div>

        {/* form card */}
        <div className="rounded-[1rem] bg-sr-card p-6 shadow-[var(--sr-shadow)] sm:p-8" style={crimson}>
          <div className="mb-6 space-y-2">
            <h1 className="font-sr-display text-2xl font-bold text-sr-ink">{title}</h1>
            <p className="text-sm leading-7 text-sr-muted">{sub}</p>
          </div>
          {children}
        </div>
      </div>
    </main>
  );
}
