/**
 * Loading placeholders that match the shape of the content they replace.
 * A centred logo told the user nothing and let the page jump when the real
 * content arrived (CLS); these hold the same boxes, so nothing moves.
 */

function Bar({ w = "100%", h = 12 }: { w?: string; h?: number }) {
  return <span className="block rounded-[6px] bg-surface2" style={{ width: w, height: h }} />;
}

export function CardSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="space-y-3 rounded-[16px] border border-line bg-surface p-5">
      <Bar w="55%" h={14} />
      {Array.from({ length: lines }).map((_, i) => (
        <Bar key={i} w={i === lines - 1 ? "70%" : "100%"} />
      ))}
    </div>
  );
}

export function RowsSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="divide-y divide-line rounded-[16px] border border-line bg-surface">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 p-4">
          <span className="size-10 shrink-0 rounded-full bg-surface2" />
          <div className="flex-1 space-y-2">
            <Bar w={`${45 + ((i * 7) % 35)}%`} h={12} />
            <Bar w="28%" h={10} />
          </div>
          <Bar w="64px" h={10} />
        </div>
      ))}
    </div>
  );
}

export function PageSkeleton({
  cards = 4,
  rows = 6,
  heading = true,
}: {
  cards?: number;
  rows?: number;
  heading?: boolean;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="animate-pulse space-y-5"
    >
      {heading ? (
        <div className="space-y-3">
          <Bar w="180px" h={22} />
          <Bar w="320px" h={12} />
        </div>
      ) : null}
      {cards > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: cards }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 rounded-[16px] border border-line bg-surface p-5">
              <span className="size-11 shrink-0 rounded-[12px] bg-surface2" />
              <div className="flex-1 space-y-2">
                <Bar w="60%" h={10} />
                <Bar w="40%" h={18} />
              </div>
            </div>
          ))}
        </div>
      ) : null}
      {rows > 0 ? <RowsSkeleton rows={rows} /> : null}
      <span className="sr-only">جاري التحميل…</span>
    </div>
  );
}
