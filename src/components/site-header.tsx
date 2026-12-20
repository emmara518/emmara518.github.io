"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, Moon, Sun, X } from "lucide-react";
import { applyThemeDirectly } from "./theme";
import { isAdminRole, type Role } from "@/lib/rbac";
import { HeaderUserMenu } from "./header-user-menu";
import { cn } from "@/lib/utils";

type HeaderUser = { name: string; role: Role } | null;

const THEME_KEY = "dros-theme";

/** Reference nav pill: sun / moon switch on the blush capsule. */
function ThemePill() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  function toggle() {
    const next = !dark;
    setDark(next);
    applyThemeDirectly(next);
    try {
      localStorage.setItem(THEME_KEY, next ? "dark" : "light");
    } catch {
      /* storage blocked — the class on <html> still applies for this visit */
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? "تشغيل الوضع الداكن" : "إيقاف الوضع الداكن"}
      aria-pressed={dark}
      className={cn(
        "inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full px-3 transition-colors",
        dark ? "bg-sr-surface2 text-white" : "bg-sr-blush text-sr-on-primary",
      )}
    >
      <Sun size={16} className={dark ? "opacity-50" : "opacity-100"} />
      <Moon size={16} className={dark ? "opacity-100" : "opacity-60"} />
    </button>
  );
}

export function SiteHeader({ user, pending = false }: { user: HeaderUser; pending?: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  /* Reference nav, measured 2026-12-19 22:50 on mr-mohamed-saeed.com:
     position fixed, 80px tall, transparent over the hero, and once the page
     scrolls it fills with the page colour #080c14 (class bg-primary-container
     appears; no shadow, no blur, no border). Text and the log-in link are
     white; «أكونت جديد» is #cd1818 with white text.
     Variant A (homepage only) = false, variant B (every page) = true. */
  const HEADER_REFERENCE_ALL_PAGES = true;
  const overHero = HEADER_REFERENCE_ALL_PAGES || pathname === "/";
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    if (!overHero) return;
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [overHero]);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  async function logout() {
    await fetch("/api/v1/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  const dashboardHref = user && isAdminRole(user.role) ? "/admin" : "/dashboard";

  return (
    <header
      className={cn(
        "font-sr-body fixed inset-x-0 top-0 z-50 h-20",
        overHero
          ? scrolled
            ? "border-b-0 bg-sr-surface"
            : "border-b-0 bg-transparent"
          : "border-b-2 border-sr-primary bg-sr-surface",
      )}
    >
      {/* flex-row-reverse: the brand sits on the left of the RTL page, the
          account actions on the right, exactly as the reference nav does. */}
      <div className="relative mx-auto flex h-full max-w-[1320px] flex-row-reverse items-center justify-between gap-4 px-4 sm:px-8 lg:max-w-none lg:ps-[119px] lg:pe-[105px]">
        <div className="flex min-w-0 flex-row-reverse items-center gap-2 sm:gap-4">
          <Link
            href="/"
            aria-label="دروس ماث — الرئيسية"
            /* Phone: the reference centres the logo on the bar (x 156 of 390),
               so it leaves the flex row and sits on the centre line. It stays
               a live link there — the menu button ends at x 330 and the logo at
               234, so there is no overlap left to shield. */
            className="inline-flex min-h-11 shrink-0 items-center max-sm:absolute max-sm:left-1/2 max-sm:top-1/2 max-sm:-translate-x-1/2 max-sm:-translate-y-1/2"
          >
            <Image
              src="/brand/logo.svg"
              alt="دروس ماث"
              width={78}
              height={56}
              priority
              className="h-11 w-auto sm:h-14"
            />
          </Link>
          <ThemePill />
        </div>

        <div className="flex min-w-0 items-center gap-2 sm:gap-8">
          {user ? (
            /* The reference puts a bell and the avatar in the public header and
               keeps the name inside the user menu. */
            <HeaderUserMenu
              name={user.name}
              roleLabel={isAdminRole(user.role) ? "لوحة الإدارة" : "طالب"}
              dashboardHref={dashboardHref}
            />
          ) : (
            <>
              <Link
                href="/register"
                className="hidden shrink-0 items-center gap-2 rounded-[12px] bg-sr-primary px-[22.5px] py-2 font-sr-display text-sm font-semibold text-white transition-transform hover:brightness-110 sm:inline-flex"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
                  <path
                    d="M15 20a5 5 0 0 0-10 0M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8m9 9v-4m2 2h-4"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
                أكونت جديد
              </Link>
              <Link
                href="/login"
                className="hidden min-h-11 shrink-0 items-center gap-2 whitespace-nowrap px-[22.5px] py-2 text-sm font-semibold text-sr-ink transition-colors hover:text-sr-primary sm:inline-flex"
              >
                تسجيل دخولك
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
                  <path
                    d="M20 12H4m0 0 6-6m-6 6 6 6"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </Link>
            </>
          )}

          <button
            onClick={() => setOpen((v) => !v)}
            aria-label="القائمة"
            aria-expanded={open}
            className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-[12px] border border-sr-line text-sr-ink md:hidden"
          >
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {open ? (
        <div className="border-b border-sr-line bg-sr-surface px-4 pb-5 pt-2 md:hidden">
          <nav className="grid gap-2" aria-label="قائمة الجوال">
            <Link href="/" className="rounded-[12px] px-4 py-4 text-sm font-semibold text-sr-ink hover:bg-sr-surface2">
              الرئيسية
            </Link>
            {user ? (
              <>
                <Link
                  href={dashboardHref}
                  className="rounded-[12px] px-4 py-4 text-sm font-semibold text-sr-ink hover:bg-sr-surface2"
                >
                  {isAdminRole(user.role) ? "لوحة الإدارة" : "لوحة الطالب"}
                </Link>
                <button
                  onClick={logout}
                  className="rounded-[12px] px-4 py-4 text-start text-sm font-semibold text-sr-muted hover:bg-sr-surface2"
                >
                  تسجيل الخروج
                </button>
              </>
            ) : (
              <>
                <Link href="/login" className="rounded-[12px] px-4 py-4 text-sm font-semibold text-sr-ink hover:bg-sr-surface2">
                  تسجيل الدخول
                </Link>
                <Link
                  href="/register"
                  className="rounded-[12px] bg-sr-primary px-4 py-4 text-center text-sm font-bold text-white"
                >
                  إنشاء حساب جديد
                </Link>
              </>
            )}
          </nav>
        </div>
      ) : null}
    </header>
  );
}
