"use client";

import type { ReactNode } from "react";

/**
 * Phone layout for the admin tables: one card per row.
 *
 * A table squeezed into 390px is unreadable (columns clipped, names wrapping over
 * several lines), and "no horizontal scroll" does not make it usable. Every admin
 * table renders its rows as cards below `md`, and keeps the real table above it.
 */
export function MobileList<T>({ items, render }: { items: T[]; render: (item: T) => ReactNode }) {
  if (items.length === 0) return null;
  return <div className="space-y-2.5 md:hidden">{items.map(render)}</div>;
}

/** One card row: title + badge on top, label/value pairs, actions at the bottom. */
export function MobileRow({
  title,
  badge,
  meta,
  actions,
}: {
  title: ReactNode;
  badge?: ReactNode;
  meta: { label: string; value: ReactNode }[];
  actions?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-line bg-surface p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1 text-sm font-extrabold leading-relaxed text-ink">{title}</div>
        {badge}
      </div>
      <dl className="mt-2 space-y-1">
        {meta.map((m) => (
          <div key={m.label} className="flex items-center justify-between gap-2 text-xs">
            <dt className="shrink-0 text-muted">{m.label}</dt>
            <dd className="min-w-0 text-right font-semibold leading-relaxed text-ink [overflow-wrap:anywhere]">{m.value}</dd>
          </div>
        ))}
      </dl>
      {actions && <div className="mt-2.5 flex flex-wrap items-center gap-1.5">{actions}</div>}
    </div>
  );
}
