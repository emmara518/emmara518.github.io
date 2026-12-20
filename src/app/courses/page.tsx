import type { Metadata } from "next";
import { CatalogBrowser } from "@/components/catalog-browser";
import { listCourses, listGrades, listSubjects } from "@/lib/services/catalog.service";

// Static with background revalidation: the catalog changes when the teacher
// edits it, not per visitor, so the CDN serves one cached copy for a minute.
/* Deliberate: the catalogue is cached for a minute (here and at the edge in
   proxy.ts), so a lesson added a moment ago can still show the old count on a
   course card. The admin table and the course page are immediate. Do not drop
   this cache to make the card tick instantly — it would put a database query on
   every catalogue visit. */
// Rendered per request, never from a prerendered copy. The page used to be
// ISR with `revalidate = 60`, and Vercel answers a stale entry with
// `stale-while-revalidate` for up to a year: a fetch or a link preview could
// get an older build's HTML while a browser got the current one. The catalog
// is a single indexed query, so serving it fresh costs little and the header
// now tells the truth (`no-store`).
export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = { title: "الكورسات" };

export default async function CoursesPage({
  searchParams,
}: {
  searchParams: Promise<{ grade?: string }>;
}) {
  const { grade } = await searchParams;
  const [courses, grades, subjects] = await Promise.all([
    listCourses(grade ? { gradeSlug: grade } : undefined),
    listGrades(),
    listSubjects(),
  ]);

  return (
    <main className="site-ref min-h-screen pt-20">
      <section className="mx-auto max-w-[1320px] px-4 pt-6 sm:px-8">
        <div className="rounded-[1.3rem] bg-sr-card px-6 py-7 shadow-[var(--sr-shadow)] sm:px-8">
          <p className="text-xs font-bold text-sr-primary">كل الكورسات</p>
          <h1 className="mt-2 font-sr-display text-2xl font-bold text-sr-ink sm:text-[24px]">
            كورسات دروس ماث
          </h1>
          <div className="mt-4 h-1 w-24 rounded-full bg-sr-primary/70" aria-hidden />
          <p className="mt-4 max-w-xl text-sm leading-8 text-sr-muted">
            اختر صفك وفرع الرياضيات، وابدأ بالدروس المجانية قبل الاشتراك — كل كورس يشمل ملفات
            واختبارات إلكترونية.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-[1320px] px-4 py-8 sm:px-8">
        <CatalogBrowser
          initialCourses={courses}
          grades={grades.map((g) => ({ id: g.id, name: g.name, slug: g.slug }))}
          subjects={subjects.map((s) => ({ id: s.id, name: s.name, slug: s.slug }))}
          initialGrade={grade ?? ""}
        />
      </div>
    </main>
  );
}
