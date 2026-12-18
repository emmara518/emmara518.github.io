import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CourseCard, SectionTitle, WhatsAppFab } from "@/components/site/ref-parts";
import { listCourses, listGrades } from "@/lib/services/catalog.service";

export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ grade: string }> }): Promise<Metadata> {
  const { grade } = await params;
  const grades = await listGrades();
  const g = grades.find((x) => x.slug === grade);
  return { title: g ? `كورسات ${g.name}` : "سنة دراسية غير موجودة" };
}

/** Folder mark used on the reference's category cards. */
function FolderIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M3 7.5A2.5 2.5 0 0 1 5.5 5h3.2c.7 0 1.3.3 1.7.9l.9 1.1h7.2A2.5 2.5 0 0 1 21 9.5v7A2.5 2.5 0 0 1 18.5 19h-13A2.5 2.5 0 0 1 3 16.5z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default async function YearPage({
  params,
  searchParams,
}: {
  params: Promise<{ grade: string }>;
  searchParams: Promise<{ subject?: string }>;
}) {
  const [{ grade }, { subject }] = await Promise.all([params, searchParams]);
  const grades = await listGrades();
  const current = grades.find((g) => g.slug === grade);
  if (!current) notFound();

  const courses = await listCourses({ gradeSlug: grade });

  // Category cards: one per subject that actually holds courses in this year.
  const bySubject = new Map<string, { name: string; slug: string; count: number }>();
  for (const c of courses) {
    const key = c.subjectSlug || "other";
    const row = bySubject.get(key) ?? { name: c.subjectName, slug: c.subjectSlug || "other", count: 0 };
    row.count += 1;
    bySubject.set(key, row);
  }
  const categories = [...bySubject.values()].sort((a, b) => b.count - a.count);

  const shown = subject ? courses.filter((c) => (c.subjectSlug || "other") === subject) : [];
  const activeCategory = categories.find((c) => c.slug === subject);

  return (
    <main className="site-ref min-h-screen pt-20">
      <section className="mx-auto max-w-[1320px] px-4 pb-4 pt-10 sm:px-8 sm:pt-14">
        <nav className="mb-3 flex items-center gap-2 text-sm text-sr-muted" aria-label="المسار">
          <Link href="/" className="hover:text-sr-primary">
            الرئيسية
          </Link>
          <span aria-hidden>/</span>
          <span className="text-sr-ink">{current.name}</span>
        </nav>
        <SectionTitle align="start">{current.name} - لغات</SectionTitle>
        <p className="mt-4 max-w-xl text-sm leading-7 text-sr-muted">
          {courses.length > 0
            ? `${courses.length} كورس متاح في ${current.name} — اختر التصنيف اللي يناسبك وابدأ.`
            : `لسه مفيش كورسات منشورة في ${current.name}.`}
        </p>
      </section>

      <section className="mx-auto max-w-[1320px] px-4 py-8 sm:px-8">
        {subject ? (
          <>
            <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-sr-display text-2xl font-bold text-sr-ink sm:text-3xl">
                {activeCategory?.name ?? "الكورسات"}
              </h2>
              <Link
                href={`/years/${grade}`}
                className="inline-flex items-center gap-2 rounded-full border border-sr-primary px-4 py-2 text-sm font-bold text-sr-primary transition-colors hover:bg-sr-primary hover:text-white"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
                  <path d="M9 6l6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                رجوع للتصنيفات
              </Link>
            </div>

            {shown.length === 0 ? (
              <p className="rounded-[1rem] border border-dashed border-sr-line bg-sr-surface2 px-6 py-10 text-center text-sm text-sr-muted">
                لا توجد كورسات في هذا التصنيف بعد.
              </p>
            ) : (
              <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
                {shown.map((c) => (
                  <CourseCard
                    key={c.id}
                    slug={c.slug}
                    title={c.title}
                    summary={c.summary}
                    priceCents={c.priceCents}
                    priceBeforeDiscountCents={c.priceBeforeDiscountCents}
                    coverImageUrl={c.coverImageUrl}
                    subjectName={c.subjectName}
                  />
                ))}
              </div>
            )}
          </>
        ) : categories.length === 0 ? (
          <p className="rounded-[1rem] border border-dashed border-sr-line bg-sr-surface2 px-6 py-12 text-center text-sm text-sr-muted">
            لسه مفيش كورسات منشورة في السنة دي — تابعنا قريبًا.
          </p>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((cat) => (
              <Link
                key={cat.slug}
                href={`/years/${grade}?subject=${encodeURIComponent(cat.slug)}`}
                className="group flex items-center justify-between gap-3 rounded-[1rem] border border-dashed border-sr-primary/70 bg-sr-surface2 px-5 py-6 transition-colors hover:border-sr-primary hover:bg-sr-blush/30"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-sr-blush text-sr-primary">
                  <FolderIcon />
                </span>
                <span className="min-w-0 flex-1 text-start">
                  <span className="block truncate text-base font-bold text-sr-ink">{cat.name}</span>
                  <span className="mt-1 block text-xs text-sr-muted">{cat.count} كورس</span>
                </span>
                <span
                  aria-hidden
                  className="grid size-8 shrink-0 place-items-center rounded-full bg-sr-card text-sr-muted shadow-sm transition-colors group-hover:text-sr-primary"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <path d="M15 6l-6 6 6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <WhatsAppFab />
    </main>
  );
}
