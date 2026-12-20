"use client";

/**
 * The reference's failure message for the year page («حدث خطأ اثناء
 * التحميل»), with a retry that re-runs the server render.
 */
export default function YearError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="site-ref min-h-screen">
      <section className="mx-auto max-w-[1425px] px-4 pb-[112px] pt-[224px]">
        <div className="flex flex-col items-center gap-4">
          <p role="alert" className="text-center text-[18px] font-bold text-sr-ink">
            حدث خطأ اثناء التحميل
          </p>
          <button
            type="button"
            onClick={reset}
            className="h-[44px] rounded-[6px] bg-[#7C3AED] px-6 text-sm font-bold text-white"
          >
            حاول تاني
          </button>
        </div>
      </section>
    </main>
  );
}
