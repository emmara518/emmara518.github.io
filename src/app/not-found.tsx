export const dynamic = "force-dynamic";

import Link from "next/link";
import { Home, Search } from "lucide-react";

export default function NotFound() {
  return (
    <main className="site-ref min-h-screen pt-20">
      <div className="mx-auto grid max-w-[900px] place-items-center px-4 py-16 text-center sm:px-8">
        <div className="w-full rounded-[1.3rem] bg-sr-card px-6 py-12 shadow-[var(--sr-shadow)] sm:px-12">
          <p className="font-sr-display text-[88px] font-bold leading-none text-sr-primary sm:text-[120px]">
            404
          </p>
          <h1 className="mt-2 font-sr-display text-2xl font-bold text-sr-ink sm:text-3xl">
            الصفحة دي خارج نطاق الحل
          </h1>
          <div className="mx-auto mt-4 h-1 w-24 rounded-full bg-sr-primary/70" aria-hidden />
          <p className="mx-auto mt-4 max-w-md text-sm leading-8 text-sr-muted">
            زي ما بنبحث عن قيمة مش موجودة في المجال… الرابط اللي فتحته مش موجود. ارجع للرئيسية أو شوف
            الكورسات المتاحة وكمّل من هناك.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-[.4rem] bg-sr-primary px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-[#BE123C]"
            >
              <Home size={16} /> الصفحة الرئيسية
            </Link>
            <Link
              href="/courses"
              className="inline-flex items-center gap-2 rounded-[.4rem] border border-sr-line px-5 py-3 text-sm font-bold text-sr-ink transition-colors hover:border-sr-primary hover:text-sr-primary"
            >
              <Search size={16} /> كل الكورسات
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
