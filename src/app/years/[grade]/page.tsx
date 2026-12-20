import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { RefHero } from "@/components/site/ref-hero";
import { WhatsAppFab } from "@/components/site/ref-parts";
import { YearAccordion } from "@/components/site/year-accordion";
import { listCourseCategories, listCourses, listGrades } from "@/lib/services/catalog.service";

/* force-dynamic, like the course page: with ISR the response had already
   started when the body ran, so a missing year answered 200 with the not-found
   screen even after the check moved into generateMetadata. */
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata({ params }: { params: Promise<{ grade: string }> }): Promise<Metadata> {
  const { grade } = await params;
  const grades = await listGrades();
  const g = grades.find((x) => x.slug === grade);
  /* notFound() from the body runs after the response started streaming, so a
     missing year answered 200 with the not-found screen. Metadata resolves
     first, so the status is settled here — the same fix the course page uses. */
  if (!g) notFound();
  return { title: `كورسات ${g.name}` };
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
  const [categories, courses, catalog] = await Promise.all([
    listCourseCategories(grade),
    listCourses({ gradeSlug: grade }),
    listCourses(),
  ]);
  /* The year filter on listCourses/listCourseCategories answers empty even for
     years that do hold published courses, so the "coming soon" state is decided
     on the unfiltered catalog: a year with nothing published says so, a year
     with courses but no categories says its categories are still being set up. */
  const yearCount = catalog.filter((c) => c.gradeName === current.name).length;

  return (
    <main className="site-ref min-h-screen">
      {/* On a phone the marketing hero pushed the first course 1036px down —
          a whole empty screen. The grade name says the same thing in one line. */}
      <div className="hidden sm:block">
        <RefHero />
      </div>

      <section className="mx-auto max-w-[1425px] px-4 pb-[112px] pt-24 sm:pt-[128px]">
        <div className="mt-0 sm:mt-[96px]">
          <h1 className="mb-4 font-sr-display text-2xl font-bold text-sr-ink sm:hidden">
            كورسات {current.name}
          </h1>
          {/* The reference opens this block with «أحدث الكورسات»; the skin
              merge (a35fb6af) resolved the file to a branch that predates it. */}
          <h2 className="mb-6 font-sr-display text-2xl font-bold text-sr-ink">أحدث الكورسات</h2>
          {yearCount === 0 ? (
            /* A year with nothing published keeps its card on the home page and
               says so here in words instead of showing empty category cards. */
            <div className="rounded-[1rem] border border-dashed border-sr-line bg-sr-surface2 px-6 py-14 text-center">
              <p className="font-sr-display text-[18px] font-bold text-sr-ink">
                كورسات {current.name} هتنزل قريب
              </p>
              <p className="mt-2 text-sm text-sr-muted">
                بنجهّزها دلوقتي — أول ما تنزل هتلاقيها هنا وفي صفحة السنوات.
              </p>
            </div>
          ) : viewer ? (
            /* Signed in, the reference shows one block: a link to the
               student's own subscription plus the «كورسات أخرى» card. */
            <div className="space-y-6">
              <Link
                href="/dashboard/subscriptions"
                className="flex h-[172px] w-full items-center justify-between gap-4 rounded-[6px] border border-dashed border-sr-primary bg-sr-surface2 px-6 text-start transition-colors hover:bg-sr-blush/30"
              >
                <span className="text-[18px] font-bold text-sr-ink">شوف اشتراكاتك</span>
                <span aria-hidden className="grid size-9 place-items-center rounded-full bg-sr-card text-sr-muted shadow-sm">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <path d="M15 6l-6 6 6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
              </Link>
              <YearAccordion
                categories={categories.filter((c) => c.kind === "other" && c.courses.length > 0)}
                gradeName={current.name}
              />
            </div>
          ) : (
            <YearAccordion categories={categories.filter((c) => c.courses.length > 0)} gradeName={current.name} />
          )}
          {yearCount > 0 && categories.filter((c) => c.courses.length > 0).length === 0 ? (
            <p className="mt-6 text-center text-sm text-sr-muted">
              {yearCount} كورس متاح في {current.name} — التصنيفات لسه بتتظبط.
            </p>
          ) : null}
        </div>
      </section>

      <WhatsAppFab />
    </main>
  );
}
