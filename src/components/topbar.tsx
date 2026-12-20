"use client";

import Link from "next/link";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { useRouter } from "next/navigation";
import { forwardRef, useEffect, useRef, useState } from "react";
import { Bell, CheckCheck, ChevronDown, Home, LogOut, Menu, UserRound, X } from "lucide-react";
import { ThemeToggle } from "./theme";
import { LogoMark } from "@/components/logo";
import type { ShellNotification, ShellUser } from "./dashboard-shell";
import { Avatar } from "@/components/avatar";
import { timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

const ROLE_LABELS: Record<string, string> = {
  student: "طالب",
  parent: "ولي أمر",
  center: "سنتر",
  teacher: "مدرس",
};

type TopbarProps = {
  user: ShellUser;
  unreadCount: number;
  notifications: ShellNotification[];
  onToggleMobileMenu?: () => void;
  /** Where the identity block links to — parent portal overrides it. */
  identityHref?: string;
  /** Hides the hamburger trigger — used by focus mode (lesson/exam room). */
  hideMobileMenu?: boolean;
  /** Open state of the mobile drawer — drives the hamburger's aria-expanded. */
  mobileMenuOpen?: boolean;
};

export const Topbar = forwardRef<HTMLButtonElement, TopbarProps>(function Topbar(
  {
    user,
    unreadCount,
    notifications,
    onToggleMobileMenu,
    identityHref = "/dashboard/account",
    hideMobileMenu = false,
    mobileMenuOpen = false,
  },
  hamburgerRef,
) {
  const router = useRouter();
  const [bellOpen, setBellOpen] = useState(false);
  const [unread, setUnread] = useState(unreadCount);
  const [marking, setMarking] = useState(false);
  const bellRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  // Sync prop changes into local state — avoid setting state during render.
  useEffect(() => {
    setUnread(unreadCount);
  }, [unreadCount]);

  useEffect(() => {
    if (!bellOpen) return;
    function onClick(e: MouseEvent) {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) setBellOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setBellOpen(false);
    }
    // Close on scroll/resize so the dropdown never floats detached
    // from the bell on mobile.
    function onScroll() {
      setBellOpen(false);
    }
    function onResize() {
      setBellOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, [bellOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    function onClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  async function markAllRead() {
    setMarking(true);
    try {
      const res = await fetch("/api/v1/me/notifications", { method: "PATCH" });
      if (res.ok) {
        setUnread(0);
        router.refresh();
      }
    } finally {
      setMarking(false);
    }
  }

  /* The logout control sits next to the theme and notification icons in the
     header, so a mis-tap used to end the session instantly. It asked through
     window.confirm — a browser box that ignores the rest of the UI; it asks
     through the same styled dialog as every other admin/student action now. */
  const [confirmLogout, setConfirmLogout] = useState(false);

  function logout() {
    setConfirmLogout(true);
  }

  async function doLogout() {
    await fetch("/api/v1/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  const roleLabel = ROLE_LABELS[user.role] ?? "طالب";
  const showViewAll = notifications.length > 0;

  return (
    <header className="sticky top-0 z-40 flex h-13 min-w-0 items-center justify-between gap-2 border-b border-line bg-surface px-2 sm:gap-4 sm:px-4">
      {/* Mobile menu — always present when not in focus mode, but visually
          becomes the X toggle when the drawer is open. */}
      {!hideMobileMenu && (
        <button
          ref={hamburgerRef}
          onClick={onToggleMobileMenu}
          className="grid size-11 shrink-0 place-items-center rounded-[12px] border border-line bg-surface2 text-muted hover:text-ink lg:hidden"
          aria-label={mobileMenuOpen ? "إغلاق القائمة" : "فتح القائمة"}
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-nav-drawer"
        >
          {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
        </button>
      )}

      {/* Brand — the reference puts the mark at the start of the bar. */}
      <Link href="/dashboard" aria-label="دروس ماث — لوحة الطالب" className="ms-1 inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center">
        <LogoMark size={36} />
      </Link>

      {/* Spacer — the identity now lives in the user menu, so the bar is
          brand · actions only, like the reference. */}
      <div className="flex-1" />

      {/* Actions — hidden on mobile when the drawer is open, so the topbar
          doesn't cover the drawer's close button / brand area. On lg+ the
          actions are always visible. */}
      <div
        className={cn(
          "flex shrink-0 items-center gap-2",
          mobileMenuOpen && "lg:flex hidden",
        )}
      >
        <ThemeToggle className="size-11 rounded-[12px]" />

        {/* Notifications — the wrapper keeps a wider gap on mobile so a
            three-digit pill can grow away from the bell without landing on
            the identity button beside it. */}
        <div className="relative me-4" ref={bellRef}>
          <button
            onClick={() => setBellOpen((v) => !v)}
            className="relative grid size-11 place-items-center rounded-[12px] border border-line bg-surface2 text-muted transition-colors hover:border-brand hover:text-ink"
            aria-label={`الإشعارات${unread > 0 ? ` (${unread} غير مقروءة)` : ""}`}
            aria-expanded={bellOpen}
            aria-haspopup="dialog"
          >
            <Bell size={17} />
            {unread > 0 && (
              /* The badge used to hang 4px above the button (-top-1) in a 52px
                 bar, so its top arc sat on the header's top edge and read as
                 clipped. It now sits inside the bar's edge and inside the
                 button's corner, ringed in the bar colour so it never melts
                 into the bell, and it grows to fit three digits. */
              <span
                /* Anchored by its inline-start edge, not its end edge, so a
                   three-digit pill grows away from the bell instead of over
                   it. 31/35px put that edge 4.5px clear of the 17px glyph
                   inside a 40px (mobile) / 44px (sm+) button. */
                className="notif-count-badge absolute -top-0.5 start-[35px] grid h-4 min-w-4 place-items-center rounded-full bg-danger px-2 font-mono text-xs font-bold leading-none text-white ring-2 ring-surface"
              >
                {unread > 99 ? "+99" : unread > 9 ? "+9" : unread}
              </span>
            )}
          </button>

          {bellOpen && (
            <>
              {/* Mobile scrim — guarantees a reliable tap-outside target
                  on touch devices and dims the page behind the dialog. */}
              <button
                type="button"
                aria-label="إغلاق قائمة الإشعارات"
                onClick={() => setBellOpen(false)}
                className="fixed inset-0 z-40 cursor-default bg-black/40 backdrop-blur-[1px] sm:hidden"
              />
              {/* Bell dialog — anchored to the inline-end side so it opens
                  toward the viewport center in RTL. Below sm it becomes a
                  fixed sheet under the header: a 320px dropdown cannot fit
                  beside its trigger on a 375px viewport. sm+ unchanged. */}
              {notifications.length === 0 ? (
                /* The reference's empty panel, measured on their header: 192px
                   wide whatever the viewport, radius 6px, gray-100 in light and
                   gray-900 in dark, one centred line, 16px at 1440 and 15px at
                   390, 11px under the bell (10px at 390). Their bell is
                   right-aligned with the panel's right edge. */
                <div
                  role="dialog"
                  aria-label="قائمة الإشعارات"
                  className="absolute start-0 top-full z-50 mt-[11px] w-48 rounded-[6px] bg-[#F3F4F6] py-4 text-center text-[18px] leading-6 text-[#6B7280] dark:bg-[#111827] dark:text-white max-sm:mt-[10px] max-sm:text-[15px] max-sm:leading-[23px]"
                >
                  لا توجد لديك اشعارات
                </div>
              ) : (
              <div
                role="dialog"
                aria-label="قائمة الإشعارات"
                className="absolute end-0 top-full z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-[12px] border border-line bg-surface shadow-lift type-corner-mark max-sm:fixed max-sm:inset-x-4 max-sm:top-16 max-sm:mt-0 max-sm:w-auto"
              >
              <div className="flex items-center justify-between border-b border-line px-4 py-2">
                <span className="type-card-heading">الإشعارات</span>
                {unread > 0 && (
                  <button
                    onClick={markAllRead}
                    disabled={marking}
                    className="inline-flex items-center gap-2 rounded-[12px] px-2 py-2 text-xs font-bold text-brand hover:bg-surface2 disabled:opacity-50"
                  >
                    <CheckCheck size={13} />
                    تعليم الكل كمقروء
                  </button>
                )}
              </div>
              <ul className="max-h-80 divide-y divide-line overflow-y-auto">
                {notifications.length === 0 ? (
                  <li className="px-4 py-6 text-center text-sm font-semibold text-muted">لا إشعارات بعد.</li>
                ) : (
                  notifications.map((n) => (
                    <li
                      key={n.id}
                      className={cn("px-4 py-4 transition-colors hover:bg-surface2/60", !n.read && "bg-neon-lime-soft/40")}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-bold text-ink">{n.title}</p>
                        {!n.read && <span className="mt-1 size-1.5 shrink-0 rounded-full bg-brand" aria-label="غير مقروء" />}
                      </div>
                      {n.body ? <p className="mt-0.5 line-clamp-2 text-sm leading-relaxed text-muted">{n.body}</p> : null}
                      <p className="mt-1 font-mono text-xs text-muted/70">{timeAgo(n.createdAt)}</p>
                    </li>
                  ))
                )}
              </ul>
              {showViewAll ? (
                <div className="border-t border-line bg-surface2/40 px-4 py-2 text-center">
                  <Link
                    href="/notifications"
                    onClick={() => setBellOpen(false)}
                    className="inline-block rounded-[12px] px-2 py-2 text-xs font-bold text-brand hover:bg-surface2"
                  >
                    عرض الكل ←
                  </Link>
                </div>
              ) : null}
              </div>
              )}
            </>
          )}
        </div>


        {/* User menu — the logout control lives here now, not in the sidebar. */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label="افتح قائمة الحساب"
            className="flex min-h-10 items-center gap-2 rounded-[12px] border border-line bg-surface2 px-2 py-2 text-muted transition-colors hover:border-brand hover:text-ink sm:min-h-11 sm:px-2"
          >
            <Avatar name={user.name} src={user.avatarUrl} size="sm" />
            <ChevronDown size={14} className={cn("transition-transform", menuOpen && "rotate-180")} />
          </button>
          {menuOpen && (
            <>
              <button
                type="button"
                aria-label="إغلاق قائمة المستخدم"
                onClick={() => setMenuOpen(false)}
                className="fixed inset-0 z-40 cursor-default bg-black/20 sm:hidden"
              />
              <div
                role="menu"
                aria-label="افتح قائمة الحساب"
                className="absolute end-0 top-full z-50 mt-2 w-56 overflow-hidden rounded-[12px] border border-line bg-surface shadow-lift"
              >
                <div className="border-b border-line px-4 py-2">
                  <p className="truncate text-sm font-bold text-ink">{user.name}</p>
                  <p className="text-xs font-semibold text-muted">{roleLabel}</p>
                </div>
                <Link
                  href={identityHref}
                  role="menuitem"
                  onClick={() => setMenuOpen(false)}
                  className="flex min-h-11 items-center gap-2 px-4 text-sm font-bold text-ink hover:bg-surface2"
                >
                  <UserRound size={15} />
                  حسابي
                </Link>
                <Link
                  href="/"
                  role="menuitem"
                  onClick={() => setMenuOpen(false)}
                  className="flex min-h-11 items-center gap-2 px-4 text-sm font-bold text-ink hover:bg-surface2"
                >
                  <Home size={15} />
                  الرئيسية العامة
                </Link>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    void logout();
                  }}
                  className="flex min-h-11 w-full items-center gap-2 border-t border-line px-4 text-start text-sm font-bold text-danger hover:bg-surface2"
                >
                  <LogOut size={15} className="-scale-x-100" />
                  تسجيل الخروج
                </button>
              </div>
            </>
          )}
        </div>
      </div>
      <ConfirmDialog
        request={
          confirmLogout
            ? {
                title: "تسجيل الخروج من حسابك؟",
                description: "هترجع لصفحة الدخول، وهتحتاج تكتب بياناتك تاني عشان ترجع للوحة.",
                confirmLabel: "اخرج من الحساب",
                tone: "danger",
                onConfirm: doLogout,
              }
            : null
        }
        onDone={() => setConfirmLogout(false)}
      />
    </header>
  );
});
