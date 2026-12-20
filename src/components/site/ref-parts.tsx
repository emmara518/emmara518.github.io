import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { formatEGPRef } from "@/lib/format";
import { courseCover } from "@/lib/cover";

/* ─────────────────────────────────────────────────────────────
   Reference-site building blocks (mr-mohamed-saeed.com parity).
   Colours and radii come from the --sr-* tokens in globals.css.
   ───────────────────────────────────────────────────────────── */

export { WhatsAppFab } from "./whatsapp-fab";

export function SectionTitle({
  children,
  className,
  align = "center",
}: {
  children: React.ReactNode;
  className?: string;
  align?: "center" | "start";
}) {
  return (
    <div className={cn("relative", align === "center" ? "text-center" : "text-start", className)}>
      <h2 className="font-sr-display text-[24px] font-bold text-sr-ink sm:text-[48px] sm:leading-[1.1]">
        {children}
      </h2>
      <svg
        viewBox="0 0 180 12"
        aria-hidden
        className={cn("mt-2 h-2.5 w-[150px] text-sr-primary", align === "center" ? "mx-auto" : "")}
        fill="none"
      >
        <path
          d="M2 8c14-6 28 2 42-2s28 2 42-2 28 2 42-2 28 2 50 2"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

/** Year (grade) card: photo with a white panel overlapping it. */
export function YearCard({
  href,
  title,
  subtitle,
  image,
}: {
  href: string;
  title: string;
  subtitle: string;
  image: string;
}) {
  return (
    <Link href={href} className="group block">
      <article className="relative">
        <div className="relative aspect-[3/2] overflow-hidden rounded-t-[1rem] bg-sr-surface2">
          <Image
            src={image}
            alt={title}
            fill
            sizes="(max-width: 768px) 100vw, 33vw"
            className="object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </div>
        <div className="relative -mt-[98px] mx-4 flex h-[192px] flex-col justify-center rounded-t-[1rem] rounded-b-[.4rem] bg-sr-card px-4 shadow-[var(--sr-shadow)] lg:-mt-10">
          <h3 className="text-center text-[18px] font-bold leading-6 text-sr-ink sm:text-[18px]">{title}</h3>
          <div className="mx-auto mt-4 h-px w-4/5 bg-sr-primary/70" />
          <p className="mt-4 text-center text-sm leading-6 text-sr-muted">{subtitle}</p>
        </div>
      </article>
    </Link>
  );
}

/** Course card: fixed-ratio cover with the white detail panel overlapping it.
 *  The whole card is one link (the reference puts no button inside the card —
 *  a click anywhere opens the course, which is also what a keyboard needs). */
export function CourseCard({
  slug,
  title,
  summary,
  priceCents,
  priceBeforeDiscountCents,
  coverImageUrl,
  gradeName,
  subjectName,
}: {
  slug: string;
  title: string;
  summary: string;
  priceCents: number;
  priceBeforeDiscountCents?: number | null;
  coverImageUrl: string | null;
  gradeName?: string;
  subjectName?: string;
}) {
  const cover = courseCover({ slug, title, subjectName, coverImageUrl });
  return (
    <Link
      href={`/courses/${slug}`}
      aria-label={title}
      data-course-card=""
      className="group relative block cursor-pointer rounded-[1rem] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sr-cta focus-visible:ring-offset-2"
    >
      <div className="relative aspect-[16/9] overflow-hidden rounded-t-[1rem] bg-sr-surface2">
        <Image
          src={cover}
          alt=""
          fill
          sizes="(max-width: 768px) 100vw, 33vw"
          className="object-cover transition-transform duration-500 group-hover:scale-105"
        />
      </div>

      <div
        data-card-panel=""
        className="relative -mt-10 mx-3 rounded-t-[1rem] rounded-b-[.4rem] bg-sr-card p-4 shadow-[var(--sr-shadow)] transition-shadow duration-300"
      >
        <div className="flex items-start justify-between gap-4">
          <h3 className="line-clamp-2 text-[18px] font-bold leading-6 text-sr-ink">{title}</h3>
          {gradeName ? (
            <span className="shrink-0 rounded-full bg-sr-blush px-2 py-2 text-[11px] font-bold text-sr-on-primary">
              {gradeName}
            </span>
          ) : null}
        </div>

        {/* Imported courses carry the source id where the summary belongs: the
            card printed a bare number («47878») as if it were a description.
            A summary that is only digits is not text — render nothing. */}
        {/^\d+$/.test((summary ?? "").trim()) ? null : (
          <p className="mt-2 line-clamp-2 text-xs leading-6 text-sr-muted">{summary}</p>
        )}

        <div className="mt-4 flex items-center gap-2 border-t border-sr-line pt-3">
          {priceBeforeDiscountCents && priceBeforeDiscountCents > priceCents ? (
            <span className="text-[11px] text-sr-muted line-through">
              {formatEGPRef(priceBeforeDiscountCents)}
            </span>
          ) : null}
          <span className="rounded-full bg-sr-teal px-4 py-2 text-xs font-bold text-white">
            {formatEGPRef(priceCents)}
          </span>
        </div>
      </div>
    </Link>
  );
}
