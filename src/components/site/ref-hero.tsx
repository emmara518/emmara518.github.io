import Link from "next/link";
import { HeroGeometry } from "./hero-geometry";

/** The reference site's hero: photo cut-out on one side, the name, tagline and
 *  the violet CTA on the other. Measured on their page — 900 tall at 1440
 *  (min-h-screen, nav overlays it), 1083 at 390, text column 544/374 wide. */
export function RefHero() {
  return (
      <section className="relative flex items-center overflow-hidden bg-white pb-6 pt-20 dark:bg-[#080c14] sm:pb-10 sm:pt-[128px] lg:min-h-screen lg:pb-0 lg:pt-[6px]">
        {/* minmax(0,1fr) on phones: the art column is 457px wide, and an auto
          column took that as its width, so the text column was centred inside
          457px instead of the screen — h1 at x 34 instead of 75. */}
        <div className="grid w-full grid-cols-[minmax(0,1fr)] items-center gap-10 px-2 sm:px-8 lg:w-[1166px] lg:grid-cols-[544px_506px] lg:gap-[116px] lg:px-0 lg:ms-[107px]">
          <div className="pt-6 max-sm:pt-[60px] text-center lg:pt-0 lg:text-start">
            <h1 className="mx-auto max-w-[240px] font-sr-body text-[44px] font-bold leading-[60px] max-sm:leading-[88px]! text-sr-ink sm:text-7xl sm:leading-[88px] lg:mx-0 lg:max-w-none lg:text-[80px] lg:leading-[120px]!">
              م/ محمد <span className="text-sr-primary">سعيد</span>
            </h1>

            {/* The reference's tagline box is 480px wide inside the 544 column
                (x 853 at 1440); ours filled the column at 544 (x 789). w-fit
                makes the box hug the line, so both sit on the same start edge. */}
            <p className="mx-auto mt-3 w-fit font-sr-body text-[16px] font-normal leading-[26px] text-sr-ink sm:mt-4 sm:text-[20px] sm:leading-[28px] lg:mx-0 lg:text-[36px] lg:leading-[40px]">
              هتفهم <span className="text-sr-blush">✕</span>{" "}
              <span className="text-sr-primary dark:text-[#ef4444]">هتتأسس = هتقفلها</span>
            </p>

            <Link
              href="/register"
              className="mt-8 max-sm:mt-24 inline-flex min-h-11 items-center gap-2 rounded-[12px] bg-sr-cta px-[41px] py-4 max-sm:py-3 sm:mt-24 lg:px-[49px] lg:py-4 font-sr-display text-[18px] font-bold leading-7 lg:text-[20px] text-white shadow-[0_3px_8px_rgba(17,17,26,0.25),0_12px_36px_rgba(0,0,0,0.1)] transition-transform hover:-translate-y-0.5 sm:text-[18px]"
            >
              اشترك دلوقتي
            </Link>
          </div>

          {/* One SVG, exactly as the reference draws it: the teacher photo as an
              <image> at their transform, the red blob, and 82 line paths that
              draw themselves in. Art box measured on their page: 457x523. */}
          <div
            className="relative mx-auto w-[210px] max-w-full sm:w-[457px]"
            style={{ aspectRatio: "457 / 523" }}
          >
            <HeroGeometry />
          </div>
        </div>
      </section>
  );
}
