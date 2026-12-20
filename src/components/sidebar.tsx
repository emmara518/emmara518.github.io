"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { LogoWordmark } from "./logo";
import { STUDENT_NAV } from "@/lib/nav";
import type { ShellUser } from "./dashboard-shell";
import { cn } from "@/lib/utils";

interface SidebarProps {
  user?: ShellUser | null;
  className?: string;
  onCloseMobile?: () => void;
}

const COLLAPSE_KEY = "student-sidebar-collapsed";

export function SidebarNav({ user, className, onCloseMobile }: SidebarProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  // Restore collapsed preference after mount (avoids SSR mismatch).
  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        setCollapsed(localStorage.getItem(COLLAPSE_KEY) === "1");
      } catch {
        /* storage unavailable */
      }
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  function toggleCollapse() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
      } catch {
        /* storage unavailable */
      }
      return next;
    });
  }

  const isRail = collapsed;

  return (
    <aside
      data-collapsed={isRail ? "true" : "false"}
      className={cn(
        "flex h-full flex-col border-e border-line bg-surface p-4 select-none transition-[width] duration-300 ease-in-out",
        isRail ? "w-[64px]" : "w-64",
        className,
      )}
    >
      {/* Brand */}
      <div
        className={cn(
          "flex shrink-0 items-center gap-2 border-b border-line pb-4 pt-1 type-corner-mark",
          isRail ? "flex-col px-0" : "px-2",
        )}
      >
        <div className="flex w-full min-w-0 flex-col">
          {/* The logo is the student's way home now that the sidebar has no
              «الرئيسية» item: it opens the dashboard home, not the public
              marketing page — otherwise the dashboard had no route back to
              itself. */}
          <Link
            href="/dashboard"
            onClick={onCloseMobile}
            aria-label="دروس ماث — الصفحة الرئيسية"
            className={cn(isRail ? "self-center" : "")}
          >
            <LogoWordmark showTagline={false} />
          </Link>
          {!isRail ? (
            <div className="type-flourish mt-2" aria-hidden />
          ) : null}
        </div>
        {/* Collapse toggle (desktop) — keeps a clean row below the wordmark
            in expanded mode and centers in collapsed mode. The mentor
            identity row that used to sit here was removed because it
            overlapped the wordmark + flourish when the sidebar folded. */}
        <button
          type="button"
          onClick={toggleCollapse}
          aria-label={isRail ? "توسيع القائمة الجانبية" : "تصغير القائمة الجانبية"}
          title={isRail ? "توسيع القائمة" : "تصغير القائمة"}
          className="hidden size-7 shrink-0 place-items-center rounded-[12px] text-muted transition-colors hover:bg-surface2 hover:text-ink lg:grid"
        >
          {isRail ? <PanelLeftOpen size={14} /> : <PanelLeftClose size={14} />}
        </button>
      </div>

      {/* Navigation — existing routes only. Overflows internally when the
          drawer is shorter than the nav list (small phones, landscape
          orientation, accessibility text-zoom). */}
      {/* Full-bleed rows: the reference's item measures 289px inside an 18rem
          sidebar, i.e. it spans the sidebar's whole width instead of sitting
          inside its padding. */}
      <nav
        className="-mx-4 mt-4 min-h-0 flex-1 space-y-1 overflow-y-auto"
        aria-label="تنقل مساحة الطالب"
      >
        {STUDENT_NAV.map((item) => {
          const isActive = item.exact
            ? pathname === item.href
            : [item.href, ...(item.match ?? [])].some(
                (path) => pathname === path || pathname.startsWith(`${path}/`),
              );
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onCloseMobile}
              aria-current={isActive ? "page" : undefined}
              title={isRail ? item.label : undefined}
              className={cn(
                "relative flex min-h-11 items-center gap-4 rounded-[12px] px-4.5 py-2 text-sm font-bold transition-colors",
                isActive
                  ? "bg-[#2563EB] text-white"
                  : "text-muted hover:bg-surface2 hover:text-ink active:bg-surface2/80",
                isRail && "justify-center",
              )}
            >
              <Icon size={17} strokeWidth={isActive ? 2.4 : 2} />
              {!isRail ? <span>{item.label}</span> : null}
            </Link>
          );
        })}
      </nav>

      {/* The student identity and the logout control live in the topbar's
          user menu (reference layout). The sidebar keeps navigation only. */}
    </aside>
  );
}
