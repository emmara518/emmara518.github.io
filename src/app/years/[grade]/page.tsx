import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RefHero } from "@/components/site/ref-hero";
import { SectionTitle, WhatsAppFab } from "@/components/site/ref-parts";
import { YearAccordion } from "@/components/site/year-accordion";
import { listCourseCategories, listCourses, listGrades } from "@/lib/services/catalog.service";

export const revalidate = 60;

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

  const [categories, courses] = await Promise.all([
    listCourseCategories(grade),
    listCourses({ gradeSlug: grade }),
  ]);

  return (
    <main className="site-ref min-h-screen">
      <RefHero />

      <section className="mx-auto max-w-[1320px] px-4 pb-[112px] pt-16 sm:px-8">
        <div className="flex h-[158px] items-center justify-center">
          <SectionTitle>أحدث الكورسات</SectionTitle>
        </div>

        <div className="mt-[112px]">
          <YearAccordion categories={categories} gradeName={current.name} />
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
