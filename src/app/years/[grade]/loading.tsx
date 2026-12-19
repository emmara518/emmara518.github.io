/**
 * The reference's own loading words for the year page («يتم الآن تحميل
 * الكورسات»), shown while the server renders the catalog. Same hero, so the
 * page does not jump when the courses arrive.
 */
export default function Loading() {
  return (
    <main className="site-ref min-h-screen">
      <section className="mx-auto max-w-[1425px] px-4 pb-[112px] pt-[224px]">
        <p
          role="status"
          aria-live="polite"
          aria-busy="true"
          className="text-center text-base font-bold text-sr-ink"
        >
          يتم الآن تحميل الكورسات
        </p>
      </section>
    </main>
  );
}
