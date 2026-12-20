import Image from "next/image";
import Link from "next/link";
import { RefHero } from "@/components/site/ref-hero";
import { SectionTitle, WhatsAppFab, YearCard } from "@/components/site/ref-parts";
import { listCourses, listGrades } from "@/lib/services/catalog.service";

// Rendered per request, never from a prerendered copy. The page used to be
// ISR with `revalidate = 60`, and Vercel answers a stale entry with
// `stale-while-revalidate` for up to a year: a fetch or a link preview could
// get an older build's HTML while a browser got the current one. The catalog
// is a single indexed query, so serving it fresh costs little and the header
// now tells the truth (`no-store`).
export const dynamic = "force-dynamic";
export const revalidate = 0;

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

  /* The reference shows four year cards, always, in this order: Prep 3 → Sec 1
     → Sec 2 → Sec 3. A year with no published courses keeps its card (an empty
     year is a content state, not a reason to change the page's shape). */
  const ORDER = ["prep-3", "sec-1", "sec-2", "sec-3"];
  const bySlug = new Map(allGrades.map((g) => [g.slug, g]));
  const grades = ORDER.map((slug) => bySlug.get(slug)).filter(
    (g): g is (typeof allGrades)[number] => Boolean(g),
  );

  return (
    <main className="site-ref min-h-screen overflow-x-clip">
      {/* ── Hero ───────────────────────────────────────────────── */}
      <RefHero />

      {/* ── Years ──────────────────────────────────────────────── */}
      <section className="mx-auto max-w-[1320px] px-2 pb-[112px] pt-16 sm:px-8">
        <div className="flex h-[169px] items-center justify-center lg:h-[158px]">
          <SectionTitle>السنوات الدراسية !</SectionTitle>
        </div>

        <div className="mt-[71px] grid gap-x-[27px] gap-y-4 sm:grid-cols-2 lg:mt-[112px] lg:grid-cols-4 lg:gap-y-16">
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
      <div className="relative pb-[173px] pt-[174px] lg:pb-[188px] lg:pt-[187px]">
      <div className="relative -rotate-2 overflow-hidden bg-sr-primary py-[72px]">
        <div className="sr-marquee-track flex h-[56px] w-max items-center gap-10 whitespace-nowrap font-sr-display text-2xl font-bold text-white">
          {Array.from({ length: 16 }).map((_, i) => (
            <span key={i} className="flex items-center gap-10">
              هتفهم و هتقفلها
            </span>
          ))}
        </div>
      </div>
      </div>

      {/* ── Why us + About ──────────────────────────────────────────
          The reference puts both blocks inside ONE panel: 1283 wide, 1057
          tall, with 80px below it. Measured on their page at 1440. */}
      <section className="relative flex justify-center">
        <div className="w-[98%] max-w-[1283px] rounded-[6px] border border-[#cbd5e1] bg-sr-panel px-6 py-12 shadow-[-5px_5px_20px_rgba(0,0,0,0.4)] sm:w-[90%] sm:px-10">
          {/* The reference's heading box is 402px wide and centred (x 512 at
              1440); ours filled the panel at 1201px. w-fit makes the box hug
              the text so the two line up. */}
          <h2 className="mx-auto w-fit text-center font-sr-display text-[24px] font-bold text-sr-primary-dark dark:text-[#ffd6e0] sm:text-[48px] sm:leading-[1.1]">
            ليه تختار دروس ماث
          </h2>

          <div className="mx-auto mt-10 grid max-w-4xl gap-6 sm:grid-cols-2">
            {WHY.map((w, i) => (
              <article
                key={w.title}
                className={`rounded-[1rem] bg-sr-blush px-6 py-[50px] text-center sm:py-8 sm:text-start ${
                  i === 2 ? "sm:col-span-2 sm:mx-auto sm:max-w-md" : ""
                }`}
              >
                <div className="flex items-center justify-center gap-4 sm:justify-start">
                  <Image src={w.icon} alt="" width={52} height={52} aria-hidden className="size-12" />
                  <h3 className="font-sr-display text-[18px] font-bold text-sr-on-primary sm:text-2xl dark:text-white">
                    {w.title}
                  </h3>
                </div>
                <p className="mt-4 text-sm leading-7 text-sr-on-primary/90 dark:text-white/90">{w.body}</p>
              </article>
            ))}
          </div>

          <div className="mt-[144px] border-t border-sr-line pt-[144px]">
            <div className="grid items-center gap-10 md:grid-cols-[1fr_auto]">
              <div className="text-center md:text-start">
                <h2 className="font-sr-display text-[24px] font-bold text-sr-ink sm:text-[48px] sm:leading-[1.1]">
                  عن منصة دروس ماث؟
                </h2>
                <p className="mt-6 text-[18px] leading-9 text-sr-ink sm:text-[18px]">
                  م.محمد سعيد وفرلك منصه متكاملة لطلاب الثانوية اولي وتانيه عشان نأسس طالبنا صح ونكمل معاهم
                  الرحلة
                </p>
                <p className="mt-2 text-[18px] leading-9 text-sr-ink sm:text-[18px]">
                  الماث مش صعب، بس محتاجة طريقة .. والطريقة عندنا سجل وشوف
                </p>
                <Link
                  href="/register"
                  className="mt-8 inline-flex items-center gap-2 rounded-[12px] bg-sr-cta px-8 py-4 font-sr-display text-[18px] font-bold text-white shadow-[0_3px_8px_rgba(17,17,26,0.25),0_12px_36px_rgba(0,0,0,0.1)]"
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
