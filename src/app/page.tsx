import Image from "next/image";
import Link from "next/link";
import { SectionTitle, WhatsAppFab, YearCard } from "@/components/site/ref-parts";
import { listCourses, listGrades } from "@/lib/services/catalog.service";

// Static with background revalidation: the catalog changes when the teacher
// edits it, not per visitor, so the CDN serves one cached copy for a minute.
export const revalidate = 60;

/** The reference site's four year cards, keyed by our grade slug. */
const GRADE_IMAGE: Record<string, string> = {
  "prep-3": "/brand/year-prep3.jpg",
  "sec-1": "/brand/year-sec1.jpg",
  "sec-2": "/brand/year-sec2.jpg",
  "sec-3": "/brand/year-sec3.jpg",
};

const FALLBACK_IMAGE = "/images/stages/prep.jpg";

const WHY = [
  {
    icon: "/brand/icon-cup.svg",
    title: "روقنا عليك",
    body: "منصة متكاملة للطالب ولوحة تحكم يقدر يقيم بيها نفسه",
  },
  {
    icon: "/brand/icon-brain.svg",
    title: "هتحس بالفرق",
    body: "تدريبات وامتحانات عشان ندربك تحل المعادلات ببساطة وسرعة",
  },
  {
    icon: "/brand/icon-books.svg",
    title: "متابعة دورية",
    body: "معاك دايما في رحلتك التعليمية هنتابع كل مشاكلك ونروقهالك",
  },
];

export default async function HomePage() {
  const [courses, allGrades] = await Promise.all([listCourses(), listGrades()]);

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
    <main className="site-ref min-h-screen overflow-x-clip">
      {/* ── Hero ───────────────────────────────────────────────── */}
      <section className="relative flex items-center overflow-hidden pb-10 pt-[128px] lg:min-h-screen lg:pt-20">
        <div className="grid w-full items-center gap-10 px-2 sm:px-8 lg:w-[1166px] lg:grid-cols-[544px_506px] lg:gap-[116px] lg:px-0 lg:ms-[107px]">
          <div className="pt-6 text-center lg:pt-0 lg:text-start">
            <h1 className="mx-auto max-w-[240px] font-sr-body text-[64px] font-bold leading-[88px] text-sr-ink sm:text-7xl lg:mx-0 lg:max-w-none lg:text-[80px] lg:leading-[120px]">
              م/ محمد <span className="text-sr-primary">سعيد</span>
            </h1>

            <p className="mt-10 font-sr-body text-[20px] font-normal leading-[28px] text-sr-ink lg:text-[36px] lg:leading-[40px]">
              هتفهم <span className="text-sr-blush">✕</span>{" "}
              <span className="text-sr-primary">هتتأسس = هتقفلها</span>
            </p>

            <Link
              href="/register"
              className="mt-14 inline-flex items-center gap-2 rounded-xl bg-sr-cta px-8 py-3 lg:py-4 font-sr-display text-[18px] font-bold leading-7 lg:text-xl text-white shadow-[0_3px_8px_rgba(17,17,26,0.25),0_12px_36px_rgba(0,0,0,0.1)] transition-transform hover:-translate-y-0.5 sm:mt-14 sm:text-xl"
            >
              <span aria-hidden>🙋</span>
              اشترك دلوقتي
            </Link>
          </div>

          <div className="relative mx-auto aspect-[374/499] w-full max-w-[520px] lg:aspect-auto">
            <div
              aria-hidden
              className="absolute inset-x-6 bottom-0 top-10 rounded-[45%_55%_60%_40%/50%] bg-sr-primary/90"
            />
            <Image
              src="/brand/teacher.webp"
              alt="م/ محمد سعيد"
              width={988}
              height={1163}
              priority
              className="relative z-10 h-auto w-full object-contain drop-shadow-[0_18px_40px_rgba(0,0,0,0.18)] lg:object-none"
            />
          </div>
        </div>
      </section>

      {/* ── Years ──────────────────────────────────────────────── */}
      <section className="mx-auto max-w-[1320px] px-4 pb-[112px] pt-16 sm:px-8">
        <div className="flex h-[158px] items-center justify-center">
          <SectionTitle>السنوات الدراسية !</SectionTitle>
        </div>

        <div className="mt-[112px] grid gap-x-[27px] gap-y-16 sm:grid-cols-2 lg:grid-cols-4">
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
      <div className="pb-[188px] pt-[187px]">
      <div className="relative -rotate-2 overflow-hidden bg-sr-primary py-[72px]">
        <div className="sr-marquee-track flex h-[56px] w-max items-center gap-10 whitespace-nowrap font-sr-display text-2xl font-bold text-white">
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
      </div>

      {/* ── Why us + About ──────────────────────────────────────────
          The reference puts both blocks inside ONE panel: 1283 wide, 1057
          tall, with 80px below it. Measured on their page at 1440. */}
      <section className="relative flex justify-center pb-20">
        <div className="w-[98%] max-w-[1283px] rounded-[1.3rem] border border-sr-line bg-sr-panel px-5 py-12 sm:w-[90%] sm:px-10">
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

          <div className="mt-[144px] border-t border-sr-line pt-[144px]">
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
                src="/brand/ms-logo.png"
                alt="Mr. Mohamed Saeed"
                width={1059}
                height={647}
                className="mx-auto h-auto w-48 sm:w-56"
              />
            </div>
          </div>
        </div>
      </section>

      <WhatsAppFab />
    </main>
  );
}
