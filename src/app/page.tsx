import Image from "next/image";
import Link from "next/link";
import { LatestCourses } from "@/components/site/latest-courses";
import { SectionTitle, WhatsAppFab, YearCard } from "@/components/site/ref-parts";
import { listCourses, listGrades } from "@/lib/services/catalog.service";

// Static with background revalidation: the catalog changes when the teacher
// edits it, not per visitor, so the CDN serves one cached copy for a minute.
export const revalidate = 60;

/** The reference site's four year cards, keyed by our grade slug. */
const GRADE_IMAGE: Record<string, string> = {
  "prep-3": "/images/assets/ref/year-prep3.jpg",
  "sec-1": "/images/assets/ref/year-sec1.jpg",
  "sec-2": "/images/assets/ref/year-sec2.jpg",
  "sec-3": "/images/assets/ref/year-sec3.jpg",
};

const FALLBACK_IMAGE = "/images/stages/prep.jpg";

const WHY = [
  {
    icon: "/images/assets/ref/cup.svg",
    title: "روقنا عليك",
    body: "منصة متكاملة للطالب ولوحة تحكم يقدر يقيم بيها نفسه",
  },
  {
    icon: "/images/assets/ref/brain.svg",
    title: "هتحس بالفرق",
    body: "تدريبات وامتحانات عشان ندربك تحل المعادلات ببساطة وسرعة",
  },
  {
    icon: "/images/assets/ref/books.svg",
    title: "متابعة دورية",
    body: "معاك دايما في رحلتك التعليمية هنتابع كل مشاكلك ونروقهالك",
  },
];

export default async function HomePage() {
  const [courses, allGrades] = await Promise.all([listCourses(), listGrades()]);

  const latest = courses.slice(0, 6);

  /* Only years that actually hold published courses get a card, in the
     reference site's order (Prep 3 → Sec 1 → Sec 2 → Sec 3 first). */
  const ORDER = ["prep-3", "sec-1", "sec-2", "sec-3"];
  const grades = allGrades
    .filter((g) => courses.some((c) => c.gradeName === g.name))
    .sort((a, b) => {
      const ia = ORDER.indexOf(a.slug);
      const ib = ORDER.indexOf(b.slug);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });

  return (
    <main className="site-ref min-h-screen overflow-x-clip pt-20">
      {/* ── Hero ───────────────────────────────────────────────── */}
      <section className="relative overflow-hidden pb-10 pt-10 sm:pt-16">
        <div className="mx-auto grid max-w-[1320px] items-center gap-10 px-4 sm:px-8 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="text-center lg:text-start">
            <h1 className="font-sr-body text-5xl font-bold leading-[1.05] text-sr-ink sm:text-7xl lg:text-[88px] lg:leading-[96px]">
              م/ محمد <span className="text-sr-primary">سعيد</span>
            </h1>

            <p className="mt-6 font-sr-body text-xl font-bold text-sr-ink sm:text-3xl">
              هتفهم <span className="text-sr-blush">✕</span>{" "}
              <span className="text-sr-primary">هتتأسس = هتقفلها</span>
            </p>

            <Link
              href="/register"
              className="mt-10 inline-flex items-center gap-2 rounded-xl bg-sr-cta px-8 py-4 font-sr-display text-lg font-bold text-white shadow-[0_3px_8px_rgba(17,17,26,0.25),0_12px_36px_rgba(0,0,0,0.1)] transition-transform hover:-translate-y-0.5 sm:mt-14 sm:text-xl"
            >
              <span aria-hidden>🙋</span>
              اشترك دلوقتي
            </Link>
          </div>

          <div className="relative mx-auto w-full max-w-[520px]">
            <div
              aria-hidden
              className="absolute inset-x-6 bottom-0 top-10 rounded-[45%_55%_60%_40%/50%] bg-sr-primary/90"
            />
            <Image
              src="/images/assets/teacher.webp"
              alt="م/ محمد سعيد"
              width={988}
              height={1163}
              priority
              className="relative z-10 h-auto w-full drop-shadow-[0_18px_40px_rgba(0,0,0,0.18)]"
            />
            <Image
              src="/images/assets/ref/doodle.svg"
              alt=""
              width={137}
              height={79}
              aria-hidden
              className="absolute -bottom-2 end-0 z-20 h-auto w-24 text-sr-blush sm:w-32"
            />
          </div>
        </div>
      </section>

      {/* ── Years ──────────────────────────────────────────────── */}
      <section className="mx-auto max-w-[1320px] px-4 py-14 sm:px-8">
        <SectionTitle>السنوات الدراسية !</SectionTitle>

        <div className="mt-14 grid gap-x-6 gap-y-16 sm:grid-cols-2 lg:grid-cols-3">
          {grades.map((g) => (
            <YearCard
              key={g.id}
              href={`/years/${g.slug}`}
              title={`${g.name} - لغات`}
              subtitle={`جميع كورسات ${g.name}`}
              image={GRADE_IMAGE[g.slug] ?? FALLBACK_IMAGE}
            />
          ))}
        </div>
      </section>

      {/* ── Slanted ticker ─────────────────────────────────────── */}
      <div className="relative my-10 -rotate-2 overflow-hidden bg-sr-primary py-4">
        <div className="sr-marquee-track flex w-max items-center gap-10 whitespace-nowrap font-sr-display text-2xl font-bold text-white">
          {Array.from({ length: 16 }).map((_, i) => (
            <span key={i} className="flex items-center gap-10">
              هتفهم و هتقفلها
              <span aria-hidden className="text-sr-blush">
                ✦
              </span>
            </span>
          ))}
        </div>
      </div>

      {/* ── Latest courses ─────────────────────────────────────── */}
      <section className="mx-auto max-w-[1320px] px-4 py-12 sm:px-8">
        <SectionTitle className="mb-10">أحدث الكورسات</SectionTitle>
        <LatestCourses courses={latest} />
      </section>

      {/* ── Why us ─────────────────────────────────────────────── */}
      <section className="mx-auto max-w-[1320px] px-4 py-10 sm:px-8">
        <div className="rounded-[1.3rem] border border-sr-line bg-sr-panel px-5 py-12 sm:px-10">
          <h2 className="text-center font-sr-display text-3xl font-bold text-sr-primary-dark sm:text-[48px] sm:leading-[1.1]">
            ليه تختار دروس ماث
          </h2>

          <div className="mx-auto mt-10 grid max-w-4xl gap-6 sm:grid-cols-2">
            {WHY.map((w, i) => (
              <article
                key={w.title}
                className={`rounded-[1rem] bg-sr-blush px-6 py-8 text-center sm:text-start ${
                  i === 2 ? "sm:col-span-2 sm:mx-auto sm:max-w-md" : ""
                }`}
              >
                <div className="flex items-center justify-center gap-3 sm:justify-start">
                  <Image src={w.icon} alt="" width={52} height={52} aria-hidden className="size-12" />
                  <h3 className="font-sr-display text-xl font-bold text-sr-on-primary sm:text-2xl">
                    {w.title}
                  </h3>
                </div>
                <p className="mt-4 text-sm leading-7 text-sr-on-primary/90">{w.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ── About ──────────────────────────────────────────────── */}
      <section className="mx-auto max-w-[1320px] px-4 py-10 sm:px-8">
        <div className="relative overflow-hidden rounded-[1.3rem] border border-sr-line bg-sr-panel px-5 py-12 sm:px-10">
          <span aria-hidden className="pointer-events-none absolute bottom-6 start-6 text-5xl text-sr-line">
            π
          </span>
          <span aria-hidden className="pointer-events-none absolute end-6 top-6 text-5xl text-sr-line">
            ∑
          </span>

          <div className="grid items-center gap-10 md:grid-cols-[1fr_auto]">
            <div className="text-center md:text-start">
              <h2 className="font-sr-display text-3xl font-bold text-sr-ink sm:text-[48px] sm:leading-[1.1]">
                عن منصة دروس ماث؟
              </h2>
              <p className="mt-6 text-base leading-9 text-sr-ink sm:text-lg">
                م.محمد سعيد وفرلك منصه متكاملة لطلاب الثانوية اولي وتانيه عشان نأسس طالبنا صح ونكمل معاهم
                الرحلة — الماث مش صعب، بس محتاجة طريقة .. والطريقة عندنا سجل وشوف.
              </p>
              <Link
                href="/register"
                className="mt-8 inline-flex items-center gap-2 rounded-xl bg-sr-cta px-8 py-4 font-sr-display text-base font-bold text-white shadow-[0_3px_8px_rgba(17,17,26,0.25),0_12px_36px_rgba(0,0,0,0.1)]"
              >
                فهمني math
                <span aria-hidden>🎓</span>
              </Link>
            </div>

            <Image
              src="/images/assets/ref/ms-logo.png"
              alt="Mr. Mohamed Saeed"
              width={1059}
              height={647}
              className="mx-auto h-auto w-48 sm:w-56"
            />
          </div>
        </div>
      </section>

      <WhatsAppFab />
    </main>
  );
}
