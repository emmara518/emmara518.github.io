import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { RefHero } from "@/components/site/ref-hero";
import { WhatsAppFab } from "@/components/site/ref-parts";
import { YearAccordion } from "@/components/site/year-accordion";
import { listCourseCategories, listCourses, listGrades } from "@/lib/services/catalog.service";

// Rendered per request, never from a prerendered copy. The page used to be
// ISR with `revalidate = 60`, and Vercel answers a stale entry with
// `stale-while-revalidate` for up to a year: a fetch or a link preview could
// get an older build's HTML while a browser got the current one. The catalog
// is a single indexed query, so serving it fresh costs little and the header
// now tells the truth (`no-store`).
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata({ params }: { params: Promise<{ grade: string }> }): Promise<Metadata> {
  const { grade } = await params;
  const grades = await listGrades();
  const g = grades.find((x) => x.slug === grade);
  return { title: g ? `كورسات ${g.name}` : "سنة دراسية غير موجودة" };
}

/**
 * Year page in the reference's shape: the home hero repeated, then the
 * subscription-category cards, with the courses opening inside the card.
 * Their page measures 2242 at 1440 (hero 1057 + the cards block + footer).
 */
export default async function YearPage({ params }: { params: Promise<{ grade: string }> }) {
  const { grade } = await params;
  const grades = await listGrades();
  const current = grades.find((g) => g.slug === grade);
  if (!current) notFound();

  const viewer = await getSessionUser();
  const [categories, courses] = await Promise.all([
    listCourseCategories(grade),
    listCourses({ gradeSlug: grade }),
  ]);

  return (
    <main className="site-ref min-h-screen">
      <RefHero />

      <section className="mx-auto max-w-[1425px] px-4 pb-[112px] pt-[128px]">
        <div className="mt-[96px]">
          {/* The reference opens this block with «أحدث الكورسات». */}
          <h2 className="mb-6 font-sr-display text-2xl font-bold text-sr-ink">أحدث الكورسات</h2>
          {viewer ? (
            /* Signed in, the reference shows one block: a link to the
               student's own subscription plus the «كورسات أخرى» card. */
            <div className="space-y-6">
              <Link
                href="/dashboard/subscriptions"
                className="flex h-[172px] w-full items-center justify-between gap-4 rounded-[6px] border border-dashed border-sr-primary bg-sr-surface2 px-5 text-start transition-colors hover:bg-sr-blush/30"
              >
                <span className="text-base font-bold text-sr-ink">شوف اشتراكاتك</span>
                <span aria-hidden className="grid size-9 place-items-center rounded-full bg-sr-card text-sr-muted shadow-sm">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <path d="M15 6l-6 6 6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
              </Link>
              <YearAccordion
                categories={categories.filter((c) => c.kind === "other")}
                gradeName={current.name}
              />
            </div>
          ) : (
            <YearAccordion categories={categories} gradeName={current.name} />
          )}
          {categories.length === 0 && courses.length > 0 ? (
            <p className="mt-6 text-center text-sm text-sr-muted">
              {courses.length} كورس متاح في {current.name} — التصنيفات لسه بتتظبط.
            </p>
          ) : null}
        </div>
      </section>

      <WhatsAppFab />
    </main>
  );
}
