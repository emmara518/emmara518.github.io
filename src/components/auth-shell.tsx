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
    <main className="site-ref bg-white pt-20">
      {/* Their auth pages are a plain two-column split: form on one side (60%),
          a full-height photo panel on the other (40%). Measured at 1440:
          form column 855 wide, its inner box 684, the panel 570 x 900. */}
      <div className="flex min-h-[900px] flex-col lg:flex-row">
        <div className="relative hidden overflow-hidden bg-gradient-to-l from-sr-primary to-[#F43F5E] text-white lg:block lg:basis-2/5">
          <Image
            src="/brand/auth-teacher.jpeg"
            alt=""
            fill
            sizes="40vw"
            className="object-cover opacity-40 mix-blend-multiply"
          />
          <div className="relative flex h-full flex-col justify-between p-10">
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
        </div>
        <div className="flex lg:basis-3/5 items-center justify-center py-12 pb-20">
          <div className="w-full px-4 lg:w-4/5 lg:px-10" style={crimson}>
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <h1 className="font-sr-body text-2xl font-bold leading-9 text-sr-ink">
                <span className="text-rose-600">{title} :</span>
              </h1>
              <span className="flex size-8 items-center justify-center">
                <Image src="/brand/logo.svg" alt="" width={32} height={32} className="size-8 object-contain" />
              </span>
            </div>
            <p className="mt-12 font-sr-body text-base leading-6 text-sr-muted">{sub}</p>
            <div className="mt-12 [&_input]:h-[51px] [&_select]:h-[51px] [&_input]:rounded-none [&_input]:border-0 [&_input]:border-b [&_input]:border-b-[#6b7280] dark:[&_input]:border-b-[#9CA3AF] [&_input]:bg-transparent [&_select]:rounded-none [&_select]:border-0 [&_select]:border-b [&_select]:border-b-[#6b7280] dark:[&_select]:border-b-[#9CA3AF] [&_select]:bg-transparent">{children}</div>
          </div>
        </div>

      </div>
    </main>
  );
}
