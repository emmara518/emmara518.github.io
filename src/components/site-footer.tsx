import Image from "next/image";
import Link from "next/link";

/* The reference's DOM order, character for character: facebook, instagram,
   tiktok, youtube. Its page is RTL, so the first item lands on the right and the
   row reads youtube -> tiktok -> instagram -> facebook from left to right. No
   `dir=ltr` and no `flex-row-reverse`: both would mirror it. */
const SOCIALS = [
  {
    href: "https://www.facebook.com/profile.php?id=100064878153452",
    icon: "/brand/social-facebook.svg",
    label: "فيسبوك",
  },
  { href: "https://www.instagram.com/droos_math", icon: "/brand/social-instagram.svg", label: "إنستجرام" },
  { href: "https://www.tiktok.com/@droosmath", icon: "/brand/social-tiktok.svg", label: "تيك توك" },
  { href: "https://www.youtube.com/@droosmath", icon: "/brand/social-youtube.svg", label: "يوتيوب" },
];

/**
 * `relative z-10` is not decoration: the app paints a fixed background layer at
 * z-0 (CosmicFluidBackground) that sits after this element in the DOM, and a
 * positioned element paints above static content. Without it the footer's own
 * colour never reached the screen — the pattern showed through it.
 */
export function SiteFooter() {
  return (
    <footer className="relative z-10 font-sr-body bg-sr-footer text-white">
      {/* On a phone the PWA install card is a fixed overlay at the bottom of the
          screen (bottom-3, ~76px tall with its padding). The footer keeps room
          for it so the credit line is never covered: 88px plus the device's
          safe area on small screens, the reference's 80px from lg up. */}
      <div className="mx-auto flex max-w-[1320px] flex-col items-center gap-5 px-4 pb-[calc(88px+env(safe-area-inset-bottom))] pt-[80px] text-center sm:px-8 lg:pb-[80px]">
        <Link href="/" aria-label="دروس ماث — الرئيسية">
          <Image
            src="/brand/logo.svg"
            alt="دروس ماث"
            width={130}
            height={93}
            className="h-24 w-auto"
          />
        </Link>

        <p className="font-sr-display text-lg leading-8">
          منصة دروس ماث
          <br />
          متخصصة للطلاب الساعين للتفوق
          <br />
          اتأسس و افهمها صح
        </p>

        <div className="mt-2 flex items-center gap-4">
          {SOCIALS.map((s) => (
            <a
              key={s.href}
              href={s.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={s.label}
              className="transition-transform hover:scale-110"
            >
              <Image src={s.icon} alt={s.label} width={40} height={40} className="size-10" />
            </a>
          ))}
        </div>

        {/* The reference's own line, character for character: the angle brackets
            are visible text, there are no literal spaces between the three
            blocks (its `space-x-2` is the only gap), the two names link to their
            Facebook profiles, and the whole line is Comfortaa at 16px. */}
        {/* Arabic inside an ltr block set in Comfortaa (a Latin-only face)
            rendered as scrambled glyphs — «تطوير» came out unreadable. The line
            is rtl, and only the two names keep the Latin face. */}
        <div
          dir="rtl"
          className="mt-[60px] flex flex-wrap items-center justify-center gap-x-2 px-5 text-center text-base opacity-90"
        >
          <span className="inline-flex items-center gap-1 font-bold"><span className="text-[#F9B39F]">{"<"}</span><span className="text-[#F7987E]">تطوير</span><span className="text-[#F9B39F]">{">"}</span></span>
          <span><a href="https://www.facebook.com/Om4rS4Ieh/" target="_blank" rel="noopener noreferrer" className="px-2 font-bold text-[#E1EAE9] hover:opacity-80" style={{ fontFamily: "var(--font-comfortaa), ui-sans-serif, sans-serif" }}>Omar</a><span>,</span><a href="https://www.facebook.com/emad.sharf.16" target="_blank" rel="noopener noreferrer" className="px-3 font-bold text-[#E1EAE9] hover:opacity-80" style={{ fontFamily: "var(--font-comfortaa), ui-sans-serif, sans-serif" }}>Emad</a></span>
          <span className="inline-flex items-center gap-1 font-bold"><span className="text-[#F9B39F]">{"<"}</span><span className="text-[#F7987E]">جميع الحقوق محفوظة © ٢٠٢٦</span><span className="text-[#F9B39F]">{">"}</span></span>
        </div>
      </div>
    </footer>
  );
}
