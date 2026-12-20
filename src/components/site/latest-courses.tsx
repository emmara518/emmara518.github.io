"use client";

import { useMemo, useState } from "react";
import { CourseCard } from "./ref-parts";
import { cn } from "@/lib/utils";
import type { CourseCardModel } from "@/lib/services/catalog.service";

type FilterKey = "all" | "free" | "paid";

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "كل الكورسات" },
  { key: "free", label: "مراجعة مجانًا" },
  { key: "paid", label: "اشتراك مدفوع" },
];

/**
 * «أحدث الكورسات» with the reference's filter row. The reference filters by
 * course kind (free revision / monthly / per-lesson); this platform's catalog
 * only records a price, so the row filters by what the data actually holds.
 */
export function LatestCourses({ courses }: { courses: CourseCardModel[] }) {
  const [filter, setFilter] = useState<FilterKey>("all");

  const shown = useMemo(() => {
    if (filter === "free") return courses.filter((c) => c.priceCents === 0);
    if (filter === "paid") return courses.filter((c) => c.priceCents > 0);
    return courses;
  }, [courses, filter]);

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-center justify-center gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className={cn(
              "cursor-pointer rounded-full border px-6 py-2 text-sm font-bold transition-colors",
              filter === f.key
                ? "border-sr-primary bg-sr-primary text-white"
                : "border-sr-line bg-sr-card text-sr-ink hover:border-sr-primary hover:text-sr-primary",
            )}
          >
            {f.label}
          </button>
        ))}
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
              coverImageUrl={c.coverImageUrl}
              subjectName={c.subjectName}
              gradeName={c.gradeName}
            />
          ))}
        </div>
      )}
    </div>
  );
}
