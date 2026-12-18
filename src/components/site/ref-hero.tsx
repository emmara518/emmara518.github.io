import Image from "next/image";
import Link from "next/link";

/** The reference site's hero: photo cut-out on one side, the name, tagline and
 *  the violet CTA on the other. Measured on their page — 900 tall at 1440
 *  (min-h-screen, nav overlays it), 1083 at 390, text column 544/374 wide. */
export function RefHero() {
  return (
      <section className="relative flex items-center overflow-hidden pb-10 pt-[128px] lg:min-h-screen lg:pt-20">
        <div className="grid w-full items-center gap-10 px-2 sm:px-8 lg:w-[1166px] lg:grid-cols-[544px_506px] lg:gap-[116px] lg:px-0 lg:ms-[107px]">
          <div className="pt-6 text-center lg:pt-0 lg:text-start">
            <h1 className="mx-auto max-w-[240px] font-sr-body text-[64px] font-bold leading-[88px] text-sr-ink sm:text-7xl lg:mx-0 lg:max-w-none lg:text-[80px] lg:leading-[120px]">
              م/ محمد <span className="text-sr-primary">سعيد</span>
            </h1>

            <p className="mt-10 font-sr-body text-[20px] font-normal leading-[28px] text-sr-ink lg:text-[36px] lg:leading-[40px]">
              هتفهم <span className="text-sr-blush">✕</span>{" "}
              <span className="text-sr-primary">هتتأسس = هتقفلها</span>
            </p>

            <Link
              href="/register"
              className="mt-14 inline-flex items-center gap-2 rounded-xl bg-sr-cta px-8 py-3 lg:py-4 font-sr-display text-[18px] font-bold leading-7 lg:text-xl text-white shadow-[0_3px_8px_rgba(17,17,26,0.25),0_12px_36px_rgba(0,0,0,0.1)] transition-transform hover:-translate-y-0.5 sm:mt-14 sm:text-xl"
            >
              <span aria-hidden>🙋</span>
              اشترك دلوقتي
            </Link>
          </div>

          <div className="relative mx-auto aspect-[374/499] w-full max-w-[520px] lg:aspect-auto">
            <div
              aria-hidden
              className="absolute inset-x-6 bottom-0 top-10 rounded-[45%_55%_60%_40%/50%] bg-sr-primary/90"
            />
            <Image
              src="/brand/teacher.webp"
              alt="م/ محمد سعيد"
              width={988}
              height={1163}
              priority
              className="relative z-10 h-auto w-full object-contain drop-shadow-[0_18px_40px_rgba(0,0,0,0.18)] lg:object-none"
            />
          </div>
        </div>
      </section>
  );
}
