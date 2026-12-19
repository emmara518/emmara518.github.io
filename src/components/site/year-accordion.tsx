"use client";

import { useState } from "react";
import Link from "next/link";
import { formatEGPRef } from "@/lib/format";
import type { CategoryGroup } from "@/lib/services/catalog.service";

/**
 * The reference's year page: a row of subscription-category cards, and the
 * courses open inside the card you pick — the page grows, the URL does not
 * change. Card measured on their page at 1440: 448 x 172, dashed crimson edge,
 * folder mark, the count under the name, a round arrow on the other side.
 */
export function YearAccordion({
  categories,
  gradeName,
}: {
  categories: CategoryGroup[];
  gradeName: string;
}) {
  const [openId, setOpenId] = useState<string | null>(null);

  /* A category with no published course is not shown: the reference only lists
     categories that hold courses, and «0 كورس» reads as an empty shelf. */
  const filled = categories.filter((c) => c.courses.length > 0);

  if (filled.length === 0) {
    return (
      <p className="rounded-[1rem] border border-dashed border-sr-line bg-sr-surface2 px-6 py-12 text-center text-sm text-sr-muted">
        لسه مفيش كورسات منشورة في السنة دي — تابعنا قريبًا.
      </p>
    );
  }

  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {filled.map((cat) => {
        const open = openId === cat.id;
        return (
          <div key={cat.id} className={open ? "sm:col-span-2 lg:col-span-3" : ""}>
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpenId(open ? null : cat.id)}
              className="flex h-[172px] w-full cursor-pointer items-center justify-between gap-4 rounded-[6px] border border-dashed border-sr-primary bg-sr-surface2 px-5 text-start transition-colors hover:bg-sr-blush/30"
            >
              <span className="flex items-center gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-sr-blush text-sr-primary">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
                    <path
                      d="M3 7.5A2.5 2.5 0 0 1 5.5 5h3.2c.7 0 1.3.3 1.7.9l.9 1.1h7.2A2.5 2.5 0 0 1 21 9.5v7A2.5 2.5 0 0 1 18.5 19h-13A2.5 2.5 0 0 1 3 16.5z"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
                <span className="min-w-0">
                  <span className="block text-base font-bold text-sr-ink">{cat.name}</span>
                  <span className="mt-1 block text-xs text-sr-muted">{cat.courses.length} كورس</span>
                </span>
              </span>

              <span className="flex items-center gap-3">
                {cat.kind === "other" ? (
                  <span className="rounded-full bg-[#FDE68A] px-3 py-1 text-[11px] font-bold text-[#111827]">
                    {gradeName}
                  </span>
                ) : null}
                <span
                  aria-hidden
                  className={`grid size-9 shrink-0 place-items-center rounded-full bg-sr-card text-sr-muted shadow-sm transition-transform ${open ? "rotate-90" : ""}`}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <path d="M15 6l-6 6 6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
              </span>
            </button>

            {open ? (
              <div className="mt-6 space-y-4">
                {cat.courses.map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-col gap-4 rounded-[6px] border border-sr-line bg-sr-card p-5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-sr-ink">{c.title}</h3>
                      <p className="mt-1 line-clamp-2 text-xs leading-6 text-sr-muted">{c.summary}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="rounded-full bg-sr-blush px-3 py-1 text-xs font-bold text-sr-on-primary">
                        {formatEGPRef(c.priceCents)}
                      </span>
                      <Link
                        href={`/courses/${c.slug}`}
                        className="rounded-[6px] border border-sr-primary px-3 py-2 text-xs font-bold text-sr-primary transition-colors hover:bg-sr-primary hover:text-white"
                      >
                        الدخول للكورس
                      </Link>
                      <Link
                        href={`/courses/${c.slug}#enroll`}
                        className="rounded-[6px] bg-sr-primary px-3 py-2 text-xs font-bold text-white transition-colors hover:brightness-110"
                      >
                        اشترك الآن!
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
