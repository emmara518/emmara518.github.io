import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import localFont from "next/font/local";
import { Baloo_Bhaijaan_2, Cairo, Comfortaa, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import { HeaderSession } from "@/components/header-session";
import { SiteFooter } from "@/components/site-footer";
import { CosmicFluidBackground } from "@/components/cosmic-fluid-background";
import { DashboardChromeGate } from "@/components/chrome-gate";
import { PwaRegister } from "@/components/pwa-register";
import { PwaChrome } from "@/components/pwa-chrome";
import { ArabicValidationBoot } from "@/components/arabic-validation-boot";

const graphikArabic = localFont({
  src: [
    {
      path: "../../public/fonts/graphik-arabic-regular.otf",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../public/fonts/graphik-arabic-medium.otf",
      weight: "500",
      style: "normal",
    },
    {
      path: "../../public/fonts/graphik-arabic-semibold.otf",
      weight: "600",
      style: "normal",
    },
    {
      path: "../../public/fonts/graphik-arabic-semibold.otf",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-graphik-arabic",
  display: "swap",
  preload: true,
  fallback: ["Segoe UI", "Tahoma", "sans-serif"],
});

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700", "800", "900"],
  variable: "--font-cairo",
  display: "swap",
});

const baloo = Baloo_Bhaijaan_2({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-baloo",
  display: "swap",
});

/* The reference's footer line is set in Comfortaa; the rest of the page is
   Almarai/El Messiri. Same two weights it uses (400 for the comma, 700 for the
   links and the bracketed words). */
const comfortaa = Comfortaa({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-comfortaa",
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plex-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "https://mr-mohamed-saeed-academy.vercel.app"),
  openGraph: {
    type: "website",
    siteName: "دروس ماث",
    locale: "ar_EG",
    title: "دروس ماث | منصة أ/ محمد سعيد للرياضيات",
    description: "كورسات رياضيات بالفيديو، اختبارات بتصحيح فوري، ومتابعة تقدم — للمرحلتين الإعدادية والثانوية.",
    images: ["/images/assets/cover-brand.svg"],
  },
  twitter: {
    card: "summary_large_image",
    title: "دروس ماث | منصة أ/ محمد سعيد للرياضيات",
    description: "كورسات رياضيات بالفيديو واختبارات بتصحيح فوري.",
    images: ["/images/assets/cover-brand.svg"],
  },
  title: {
    default: "دروس ماث | منصة أ/ محمد سعيد للرياضيات",
    template: "%s | دروس ماث",
  },
  description:
    "منصة دروس ماث للرياضيات — كورسات منظمة بالفيديو عبر YouTube، اختبارات بتصحيح فوري، محفظة وكوبونات، ومتابعة دقيقة للتقدم. للمرحلتين الإعدادية والثانوية.",
  applicationName: "DROS MATH",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "DROS MATH",
    statusBarStyle: "default",
    startupImage: "/icon-512.png",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: "/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#06080f" },
    { media: "(prefers-color-scheme: light)", color: "#f6f5f0" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

/**
 * The font variables sit on <html>, not <body>: the :root token stacks resolve
 * against them, so anything that inherits from the root (the default body text)
 * gets Cairo instead of the browser's serif default.
 */
export default function RootLayout({ children }: { children: ReactNode }) {

  return (
    <html
      lang="ar"
      dir="rtl"
      data-theme="light"
      suppressHydrationWarning
      className={`${graphikArabic.variable} ${cairo.variable} ${baloo.variable} ${plexMono.variable} ${comfortaa.variable}`}
    >
      <head>
        {/* Applies a stored public-site theme before first paint so a dark-mode
            visitor never sees the light page flash. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var t=localStorage.getItem('dros-theme');if(t==='dark'){document.documentElement.classList.add('dark');document.documentElement.setAttribute('data-theme','dark');document.documentElement.style.colorScheme='dark';}}catch(e){}",
          }}
        />
              {/* Next dev-tools bubble is dev-only chrome; keep it out of review screenshots. */}
        <style>{`nextjs-portal{display:none !important}`}</style>
        {/* Reference form fields: one bottom rule on light, none on dark
            (their dark login measures border: 0px none). Kept here because a
            rule appended to globals.css does not survive the dev build. */}
        <style>{`
          html:not(.dark) .site-ref input:not([type="checkbox"]):not([type="radio"]):not([type="submit"]),
          html:not(.dark) .site-ref select,
          html:not(.dark) .site-ref textarea{border-width:0 0 1px 0 !important;border-style:solid !important;border-color:#6b7280 !important;border-radius:0 !important;background-color:transparent !important;box-shadow:none !important}
          html.dark .site-ref input:not([type="checkbox"]):not([type="radio"]):not([type="submit"]),
          html.dark .site-ref select,
          html.dark .site-ref textarea{border-width:0 !important;border-color:transparent !important;border-radius:0 !important;background-color:transparent !important;box-shadow:none !important}
        `}</style>
      </head>
      <body className="min-h-screen font-sans antialiased bg-bg text-ink">
        <ArabicValidationBoot />
        <PwaRegister />
        <DashboardChromeGate>
          <CosmicFluidBackground />
        </DashboardChromeGate>
        <DashboardChromeGate>
          <HeaderSession />
        </DashboardChromeGate>
        <div id="main" className="relative z-10 min-h-screen">{children}</div>
        <DashboardChromeGate>
          <SiteFooter />
        </DashboardChromeGate>
        {/* After the page content: its spacer has to sit at the bottom of the
            document, or the room it reserves lands above the content instead
            of under it. */}
        <PwaChrome />
      </body>
    </html>
  );
}
