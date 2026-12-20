"use client";

import { useEffect, useRef } from "react";
import { ChevronLeft, Gauge, LogOut, Menu, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { AdminThemeToggle } from "@/app/admin/admin-theme-toggle";
import { findCategory, findSubFeature } from "./nav-config";
import { useAdminNav } from "./admin-nav-context";
import { cn } from "@/lib/utils";

interface AdminTopbarProps {
  actorName: string;
  onToggleMobileMenu: () => void;
  /** Open state of the mobile drawer — drives the hamburger's icon and
   *  hides the breadcrumb + theme toggle on mobile so the topbar doesn't
   *  visually collide with the drawer's brand area. */
  mobileOpen?: boolean;
}

export function AdminTopbar({
  onToggleMobileMenu,
  mobileOpen = false,
}: AdminTopbarProps) {
  const { category, subFeature, setCategory, setSubFeature } = useAdminNav();
  const router = useRouter();

  /* The reference puts sign-out in the top row, in words. */
  async function signOut() {
    try {
      await fetch("/api/v1/auth/logout", { method: "POST" });
    } catch {
      /* best effort */
    }
    router.push("/");
    router.refresh();
  }

  const cat = findCategory(category);
  const sub = findSubFeature(subFeature);
  const tabs = (cat?.subFeatures ?? []).filter((s) => !s.hidden);

  /* A hub can carry a dozen screens; the strip scrolls, and on a phone the
     active one started off-screen (measured: the chip sat at x −1252). */
  const stripRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const active = stripRef.current?.querySelector<HTMLElement>('.admin-tab[aria-selected="true"]');
    if (!active) return;
    active.scrollIntoView({ block: "nearest", inline: "center" });
  }, [subFeature, category]);

  return (
    <>
    <header className="sticky top-0 z-40 flex !h-14 shrink-0 items-center gap-2 border-b border-line bg-bg/85 px-4 backdrop-blur-md sm:px-6">
      {/* Mobile menu — becomes the close (X) toggle when the drawer is open. */}
      <button
        type="button"
        onClick={onToggleMobileMenu}
        aria-label={mobileOpen ? "إغلاق القائمة الجانبية" : "فتح القائمة الجانبية"}
        className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-[12px] border border-line bg-surface text-muted transition-colors hover:text-ink lg:hidden"
      >
        {mobileOpen ? <X size={17} /> : <Menu size={17} />}
      </button>

      {/* No breadcrumb. The sidebar shows where you are, the header names the
          screen, and the tab strip switches between screens — the crumb said the
          same name a third time in the first 100px. */}

      <div
        className={cn(
          "ms-auto flex shrink-0 items-center gap-2",
          mobileOpen && "lg:flex hidden",
        )}
      >
        <button
          type="button"
          onClick={() => void signOut()}
          className="inline-flex h-11 min-w-11 cursor-pointer items-center gap-2 rounded-[12px] px-4 text-sm font-semibold text-muted transition-colors hover:bg-surface2 hover:text-danger"
        >
          <LogOut size={15} className="-scale-x-100" />
          تسجيل خروج
        </button>
        <AdminThemeToggle />
      </div>
    </header>

    {/* Tab strip — the reference panel puts the active group's screens in the
        header; one click switches between them without opening the sidebar. */}
    {tabs.length > 1 ? (
      <div className="admin-tabs" role="tablist" aria-label="شاشات القسم" ref={stripRef}>
        {tabs.map((sub) => {
          const active = sub.id === subFeature;
          return (
            <button
              key={sub.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubFeature(sub.id)}
              className={cn("admin-tab", active && "is-active")}
            >
              <span>{sub.label}</span>
            </button>
          );
        })}
      </div>
    ) : null}
    </>
  );
}
