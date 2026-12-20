export const dynamic = "force-dynamic";

import Image from "next/image";
import Link from "next/link";

/**
 * 404 in the reference's shape: the same two-column split as the auth pages —
 * a 60% content column on one side and a full-height art panel on the other.
 * Measured on their page at 1440: content column 855, panel 570 x 900, the
 * "4 · 4 NOT FOUND" row 96 tall at y=371, a 8px grey rule at y=491, the note
 * at y=547 and the teal link at y=588.
 */
export default function NotFound() {
  return (
    <main className="site-ref pt-20">
      <div className="flex min-h-[900px] flex-col lg:flex-row">
        <div className="relative hidden overflow-hidden bg-[#CD1818] lg:block lg:basis-2/5">
          <Image
            src="/brand/about-illustration.png"
            alt=""
            fill
            sizes="40vw"
            className="object-cover opacity-80 mix-blend-luminosity"
          />
        </div>
        <div className="flex lg:basis-3/5 items-center justify-center px-10 pb-20">
          <div className="w-full">
            <div className="flex w-full items-center justify-center gap-6">
              <span className="font-sr-display text-[32px] font-bold leading-[48px] tracking-widest text-sr-ink">
                الصفحة غير موجودة
              </span>
              <span className="font-sr-display text-[64px] font-bold leading-[96px] text-sr-ink">4</span>
              <span aria-hidden className="grid size-[96px] place-items-center">
                <Image src="/brand/doodle-math.svg" alt="" width={96} height={96} className="size-[96px] object-contain" />
              </span>
              <span className="font-sr-display text-[64px] font-bold leading-[96px] text-sr-ink">4</span>
            </div>

            <div className="mx-auto mt-6 h-2 w-1/2 rounded-[6px] bg-[#D1D5DB]" aria-hidden />

            <div className="mt-6 flex flex-col items-center gap-2 text-center">
              <p className="font-sr-body text-[18px] font-bold leading-[30px] text-sr-muted">
                ! عذرًا و لكن هذه الصفحة غير موجودة علي الموقع
              </p>
              <p className="font-sr-body text-[18px] font-bold text-[#14B8A6]">
                <Link href="/" className="hover:underline">
                  ! العودة للصفحة الرئيسية
                </Link>
              </p>
            </div>
          </div>
        </div>

      </div>
    </main>
  );
}
