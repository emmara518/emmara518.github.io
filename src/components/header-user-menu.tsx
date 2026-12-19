"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Bell, BookOpen, Home, LogOut, MessagesSquare, Settings, Ticket, UserRound } from "lucide-react";

/**
 * The reference's public header for a signed-in visitor: a bell with its
 * notification panel and the student's avatar. The name lives inside the user
 * menu, not beside a dashboard button.
 *
 * Panel geometry measured on their header (2026-12-19): 192px wide whatever the
 * viewport, radius 6px, gray-100 in light and gray-900 in dark, one centred
 * line «لا توجد لديك اشعارات», 16px at 1440 and 15px at 390, 11px under the
 * bell (10px at 390), right edge flush with the bell. Accounts that do have
 * notifications keep our list panel — the reference shows no list state.
 */
type Note = { id: string; title: string; body: string | null; read: boolean };

export function HeaderUserMenu({
  name,
  roleLabel,
  dashboardHref,
}: {
  name: string;
  roleLabel: string;
  dashboardHref: string;
}) {
  const [bellOpen, setBellOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [notes, setNotes] = useState<Note[] | null>(null);
  const bellRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDown(e: MouseEvent) {
      const t = e.target as Node;
      if (bellRef.current && !bellRef.current.contains(t)) setBellOpen(false);
      if (menuRef.current && !menuRef.current.contains(t)) setMenuOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setBellOpen(false);
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  async function openBell() {
    const next = !bellOpen;
    setBellOpen(next);
    setMenuOpen(false);
    if (!next || notes !== null) return;
    try {
      const res = await fetch("/api/v1/me/notifications", { cache: "no-store" });
      const json = await res.json();
      const list = (json?.data?.notifications ?? json?.notifications ?? []) as Note[];
      setNotes(Array.isArray(list) ? list : []);
    } catch {
      setNotes([]);
    }
  }

  async function logout() {
    try {
      await fetch("/api/v1/auth/logout", { method: "POST" });
    } finally {
      window.location.href = "/";
    }
  }

  const initial = (name || "?").trim().charAt(0);

  return (
    <div className="flex shrink-0 items-center gap-2 sm:gap-3">
      {/* Bell */}
      <div className="relative" ref={bellRef}>
        <button
          type="button"
          onClick={openBell}
          aria-label="عرض الإشعارات"
          aria-haspopup="dialog"
          aria-expanded={bellOpen}
          className="grid size-9 cursor-pointer place-items-center rounded-full text-sr-ink transition-colors hover:text-sr-primary sm:size-10"
        >
          <Bell size={20} />
        </button>

        {bellOpen ? (
          notes === null ? null : notes.length === 0 ? (
            <div
              role="dialog"
              aria-label="قائمة الإشعارات"
              className="absolute start-0 top-full z-50 mt-[11px] w-48 rounded-[6px] bg-[#F3F4F6] py-3 text-center text-base leading-6 text-[#6B7280] dark:bg-[#111827] dark:text-white max-sm:mt-[10px] max-sm:text-[15px] max-sm:leading-[23px]"
            >
              لا توجد لديك اشعارات
            </div>
          ) : (
            <div
              role="dialog"
              aria-label="قائمة الإشعارات"
              className="absolute end-0 top-full z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-[6px] border border-line bg-surface shadow-lift"
            >
              <ul className="max-h-80 divide-y divide-line overflow-y-auto">
                {notes.map((n) => (
                  <li key={n.id} className="px-4 py-3">
                    <p className="text-sm font-bold text-ink">{n.title}</p>
                    {n.body ? <p className="mt-0.5 line-clamp-2 text-sm text-muted">{n.body}</p> : null}
                  </li>
                ))}
              </ul>
              <div className="border-t border-line px-4 py-2.5 text-center">
                <Link href="/notifications" className="text-xs font-bold text-sr-primary">
                  عرض الكل ←
                </Link>
              </div>
            </div>
          )
        ) : null}
      </div>

      {/* Avatar + menu */}
      <div className="relative" ref={menuRef}>
        <button
          type="button"
          onClick={() => {
            setMenuOpen((v) => !v);
            setBellOpen(false);
          }}
          aria-label="فتح قائمة المستخدم"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          className="grid size-9 cursor-pointer place-items-center rounded-full bg-sr-blush text-sm font-bold text-sr-on-primary sm:size-10"
        >
          {initial}
        </button>

        {menuOpen ? (
          <div
            role="menu"
            className="absolute end-0 top-full z-50 mt-2 w-56 overflow-hidden rounded-[6px] border border-line bg-surface shadow-lift"
          >
            <div className="border-b border-line px-4 py-3">
              <p className="truncate text-sm font-bold text-ink">اهلًا {name}</p>
              <p className="mt-0.5 text-xs text-muted">{roleLabel}</p>
            </div>
            {/* The reference's menu, in its order: home, forum, code top-up,
                my courses, my account, sign out. */}
            <Link
              href="/"
              role="menuitem"
              className="flex items-center gap-2 px-4 py-2.5 text-sm text-ink hover:bg-surface2"
            >
              <Home size={15} /> الصفحة الرئيسية
            </Link>
            <Link
              href="/dashboard/community"
              role="menuitem"
              className="flex items-center gap-2 px-4 py-2.5 text-sm text-ink hover:bg-surface2"
            >
              <MessagesSquare size={15} /> منتدى الطلبة
            </Link>
            <Link
              href="/dashboard/wallet"
              role="menuitem"
              className="flex items-center gap-2 px-4 py-2.5 text-sm text-ink hover:bg-surface2"
            >
              <Ticket size={15} /> شحن كود
            </Link>
            <Link
              href="/dashboard/courses"
              role="menuitem"
              className="flex items-center gap-2 px-4 py-2.5 text-sm text-ink hover:bg-surface2"
            >
              <BookOpen size={15} /> كورساتي
            </Link>
            <Link
              href={dashboardHref}
              role="menuitem"
              className="flex items-center gap-2 px-4 py-2.5 text-sm text-ink hover:bg-surface2"
            >
              <UserRound size={15} /> لوحة الطالب
            </Link>
            <Link
              href="/dashboard/settings?tab=profile"
              role="menuitem"
              className="flex items-center gap-2 px-4 py-2.5 text-sm text-ink hover:bg-surface2"
            >
              <Settings size={15} /> حسابي
            </Link>
            <button
              type="button"
              role="menuitem"
              onClick={logout}
              className="flex w-full items-center gap-2 border-t border-line px-4 py-2.5 text-start text-sm text-ink hover:bg-surface2"
            >
              <LogOut size={15} /> تسجيل الخروج
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
