import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { formatEGP } from "@/lib/format";
import { courseCover } from "@/lib/cover";

/* ─────────────────────────────────────────────────────────────
   Reference-site building blocks (mr-mohamed-saeed.com parity).
   Colours and radii come from the --sr-* tokens in globals.css.
   ───────────────────────────────────────────────────────────── */

/** Floating WhatsApp bubble, bottom-start, as on the reference site. */
export function WhatsAppFab() {
  return (
    <a
      href="https://wa.me/+201555829260"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="تواصل على واتساب"
      className="fixed bottom-5 left-5 z-40 grid size-14 place-items-center rounded-full bg-[#25D366] text-white shadow-lg transition-transform hover:scale-105"
    >
      <svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
        <path d="M12.04 2c-5.46 0-9.9 4.44-9.9 9.9 0 1.75.46 3.45 1.32 4.95L2 22l5.3-1.39a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.9-4.44 9.9-9.9S17.5 2 12.04 2m0 18.02h-.01a8.2 8.2 0 0 1-4.18-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.36c0-4.54 3.7-8.23 8.24-8.23 2.2 0 4.26.86 5.82 2.41a8.18 8.18 0 0 1 2.41 5.83c0 4.54-3.69 8.21-8.23 8.21m4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.13-.16.24-.64.8-.79.97-.14.16-.29.18-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.01-.38.11-.5.11-.11.25-.29.37-.43.13-.15.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.42-.56-.43h-.48c-.16 0-.43.06-.65.31-.23.25-.86.84-.86 2.05s.88 2.38 1 2.54c.12.17 1.73 2.64 4.19 3.7.59.25 1.04.4 1.4.51.59.19 1.12.16 1.55.1.47-.07 1.47-.6 1.68-1.18.21-.58.21-1.08.14-1.18-.06-.11-.22-.17-.47-.29" />
      </svg>
    </a>
  );
}

/** Section heading with the crimson squiggle underline from the reference. */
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
      <h2 className="font-sr-display text-3xl font-bold text-sr-ink sm:text-[48px] sm:leading-[1.1]">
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
        <div className="relative aspect-[16/10] overflow-hidden rounded-t-[1rem] bg-sr-surface2">
          <Image
            src={image}
            alt={title}
            fill
            sizes="(max-width: 768px) 100vw, 33vw"
            className="object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </div>
        <div className="relative -mt-12 mx-4 rounded-t-[1rem] rounded-b-[.4rem] bg-sr-card px-4 pb-5 pt-4 shadow-[var(--sr-shadow)]">
          <h3 className="text-center text-base font-bold leading-6 text-sr-ink sm:text-lg">{title}</h3>
          <div className="mx-auto mt-3 h-px w-4/5 bg-sr-primary/70" />
          <p className="mt-3 text-center text-sm leading-6 text-sr-muted">{subtitle}</p>
        </div>
      </article>
    </Link>
  );
}

/** Course card: fixed-ratio cover with the white detail panel overlapping it. */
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
    <article className="group relative">
      <div className="relative aspect-[16/9] overflow-hidden rounded-t-[1rem] bg-sr-surface2">
        <Image
          src={cover}
          alt={title}
          fill
          sizes="(max-width: 768px) 100vw, 33vw"
          className="object-cover transition-transform duration-500 group-hover:scale-105"
        />
      </div>

      <div className="relative -mt-10 mx-3 rounded-t-[1rem] rounded-b-[.4rem] bg-sr-card p-4 shadow-[var(--sr-shadow)]">
        <div className="flex items-start justify-between gap-3">
          <h3 className="line-clamp-2 text-base font-bold leading-6 text-sr-ink">{title}</h3>
          {gradeName ? (
            <span className="shrink-0 rounded-full bg-sr-blush px-2.5 py-1 text-[11px] font-bold text-sr-on-primary">
              {gradeName}
            </span>
          ) : null}
        </div>

        <p className="mt-2 line-clamp-2 text-xs leading-6 text-sr-muted">{summary}</p>

        <div className="mt-3 flex items-center justify-between gap-2 border-t border-sr-line pt-3">
          <span className="flex items-center gap-1.5">
            {priceBeforeDiscountCents && priceBeforeDiscountCents > priceCents ? (
              <span className="text-[11px] text-sr-muted line-through">
                {formatEGP(priceBeforeDiscountCents)}
              </span>
            ) : null}
            <span className="rounded-full bg-sr-teal px-3 py-1 text-xs font-bold text-white">
              {formatEGP(priceCents)}
            </span>
          </span>
          <div className="flex items-center gap-1.5">
            <Link
              href={`/courses/${slug}`}
              className="rounded-full border border-sr-teal px-3 py-1.5 text-[11px] font-bold text-sr-teal transition-colors hover:bg-sr-teal hover:text-white"
            >
              الدخول للكورس
            </Link>
            <Link
              href={`/courses/${slug}#enroll`}
              className="rounded-full bg-sr-teal px-3 py-1.5 text-[11px] font-bold text-white transition-colors hover:brightness-110"
            >
              اشترك الآن !
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
