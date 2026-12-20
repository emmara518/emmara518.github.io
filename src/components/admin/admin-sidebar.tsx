"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  Command,
  ExternalLink,
  Gauge,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from "lucide-react";
import { CATEGORIES, findSubFeature, referenceSidebarGroups, visibleCategories } from "./nav-config";
import type { CategoryDef } from "./nav-config";
import { useAdminNav } from "./admin-nav-context";
import { ROLE_LABELS, permissionsFor, type Role } from "@/lib/rbac";
import { cn } from "@/lib/utils";

const COLLAPSE_KEY = "admin-sidebar-collapsed";
const OPEN_GROUPS_KEY = "admin-sidebar-open-groups";

interface AdminSidebarProps {
  className?: string;
  /** "mobile" forces the expanded layout inside the drawer. */
  variant?: "desktop" | "mobile";
  actorName: string;
  actorRole: string;
  onCloseMobile?: () => void;
}

export function AdminSidebar({
  className,
  variant = "desktop",
  actorName,
  actorRole,
  onCloseMobile,
}: AdminSidebarProps) {
  const router = useRouter();
  const {
    category: activeCategory,
    subFeature: activeSubFeature,
    setCategory,
    setSubFeature,
    badges,
  } = useAdminNav();

  const [collapsed, setCollapsed] = useState(false);
  /* Which groups are unfolded. 65 screens in one column is a wall; the group
     holding the current screen opens by itself and the rest stay folded. */
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  /* Restore collapsed preference after mount (avoids SSR mismatch) */
  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        setCollapsed(localStorage.getItem(COLLAPSE_KEY) === "1");
        const raw = localStorage.getItem(OPEN_GROUPS_KEY);
        if (raw) setOpenGroups(JSON.parse(raw) as Record<string, boolean>);
      } catch {
        /* storage unavailable */
      }
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  function toggleGroup(key: string) {
    setOpenGroups((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem(OPEN_GROUPS_KEY, JSON.stringify(next));
      } catch {
        /* storage unavailable */
      }
      return next;
    });
  }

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

  /* Ctrl+B toggles the rail — a world-class panel shortcut. */
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        toggleCollapse();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function logout() {
    onCloseMobile?.();
    try {
      await fetch("/api/v1/auth/logout", { method: "POST" });
    } catch {
      /* best effort */
    }
    router.push("/");
    router.refresh();
  }

  const isMobile = variant === "mobile";
  const isRail = !isMobile && collapsed;
  const roleLabel = ROLE_LABELS[actorRole as Role] ?? actorRole;
  const initials = actorName.trim().charAt(0) || "م";
  const actorPerms = permissionsFor((actorRole as Role) || "student");
  const visible = visibleCategories(actorPerms);
  /* The flat list follows the reference panel's order — 19 groups, a hairline
     between them, no accordion, every screen one click away. Each group is
     rendered as a pseudo-category so the existing markup stays the same; the
     icon rail keeps the category list it was built for. */
  const allowedCats = new Set(visible.map((c) => c.id));
  const cats: typeof visible = visible.flatMap((c) => [c]);
  /* Group heads need names of their own: the reference splits the sidebar into
     hairlines, so several groups belong to the same hub and would otherwise
     all read «المنتدى والرسائل». First group keeps the hub name, later ones
     take their first screen's name. */
  const usedGroupLabels = new Set<string>();
  const refCats = referenceSidebarGroups()
    .map((group) => {
      const items = group.items.filter((sub) => {
        const owner = findSubFeature(sub.id);
        return owner ? allowedCats.has(owner.category.id) : false;
      });
      if (items.length === 0) return null;
      const owner = findSubFeature(items[0].id);
      const hubLabel = owner?.category.label ?? "";
      const label = usedGroupLabels.has(hubLabel)
        ? (items[0]?.label ?? hubLabel)
        : hubLabel;
      usedGroupLabels.add(hubLabel);
      return {
        id: group.key as unknown as CategoryDef["id"],
        label,
        description: "",
        icon: owner?.category.icon ?? visible[0].icon,
        subFeatures: items,
      };
    })
    .filter((g): g is CategoryDef => g !== null);
  const navList: CategoryDef[] = isRail ? cats : refCats;
  /* The group that owns the current screen is always unfolded, whether the
     visitor is there because they clicked or because they reloaded. */
  const activeGroupKey = String(
    navList.find((g) => g.subFeatures.some((sub) => sub.id === activeSubFeature))?.id ?? ""
  );
  const isGroupOpen = (key: string) => Boolean(openGroups[key]) || key === activeGroupKey;

  return (
    <aside
      className={cn(
        "flex h-full select-none flex-col border-e border-line bg-surface transition-[width] duration-300 ease-in-out",
        isRail ? "w-[76px]" : "w-72",
        className
      )}
    >
      {/* ── Brand ── */}
      <div
        className={cn(
          "flex items-center gap-2.5 border-b border-line py-3.5",
          isRail ? "flex-col px-2" : "px-3"
        )}
      >
        <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand text-white shadow-xs">
          <Gauge size={18} />
        </div>
        {!isRail && (
          <div className="min-w-0 leading-tight">
            <p className="truncate font-brand text-sm font-bold text-ink">دروس ماث</p>
            <p className="text-xs font-medium text-muted">مركز تحكم الإدارة</p>
          </div>
        )}
        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="إغلاق القائمة"
            className="ms-auto grid size-8 cursor-pointer place-items-center rounded-lg text-muted transition-colors hover:bg-surface2 hover:text-ink"
          >
            <X size={16} />
          </button>
        ) : (
          <button
            type="button"
            onClick={toggleCollapse}
            aria-label={isRail ? "توسيع القائمة الجانبية" : "تصغير القائمة الجانبية"}
            title={isRail ? "توسيع القائمة" : "تصغير القائمة"}
            className={cn(
              "hidden size-8 cursor-pointer place-items-center rounded-lg text-muted transition-colors hover:bg-surface2 hover:text-ink lg:grid",
              isRail ? "" : "ms-auto"
            )}
          >
            {isRail ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}
          </button>
        )}
      </div>

      {/* ── Navigation ── */}
      <nav aria-label="تنقل لوحة الإدارة" className="custom-scrollbar flex-1 overflow-y-auto overflow-x-hidden p-3">
        <ul className="space-y-0.5">
          {navList.map((cat, catIndex) => {
            const CatIcon = cat.icon;
            const isActiveCat = cat.id === activeCategory;
            const visibleSubs = cat.subFeatures.filter((sub) => !sub.hidden);

            /* Icon rail mode */
            if (isRail) {
              return (
                <li key={cat.id} className="flex justify-center py-0.5">
                  <button
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    title={cat.label}
                    aria-label={cat.label}
                    aria-current={isActiveCat ? "true" : undefined}
                    className={cn(
                      "grid size-10 cursor-pointer place-items-center rounded-xl transition-colors",
                      isActiveCat
                        ? "bg-brand/10 text-brand ring-1 ring-brand/40"
                        : "text-muted hover:bg-surface2 hover:text-ink"
                    )}
                  >
                    <CatIcon size={18} />
                  </button>
                </li>
              );
            }

            /* Flat list, groups separated by a hairline — the reference panel's
               sidebar shape: every screen reachable in one click. */
            const groupKey = String(cat.id);
            const groupOpen = isGroupOpen(groupKey);
            const groupItems = visibleSubs.length;
            return (
              <li key={cat.id}>
                {catIndex > 0 ? <div className="my-2.5 border-t border-line" aria-hidden /> : null}
                {/* The section head is the control: a chevron that turns, a real
                    button, aria-expanded for screen readers and Enter/Space for
                    free because it is a <button>. */}
                <button
                  type="button"
                  onClick={() => toggleGroup(groupKey)}
                  aria-expanded={groupOpen}
                  aria-controls={`admin-group-${groupKey}`}
                  className="flex min-h-10 w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-bold text-muted transition-colors hover:bg-surface2 hover:text-ink"
                >
                  <ChevronDown
                    size={13}
                    aria-hidden
                    className={cn("shrink-0 transition-transform duration-200 motion-reduce:transition-none", groupOpen ? "" : "-rotate-90")}
                  />
                  <span className="min-w-0 flex-1 truncate text-start">{cat.label}</span>
                  <span className="shrink-0 rounded-full bg-surface2 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-muted">
                    {groupItems}
                  </span>
                </button>
                <div
                  id={`admin-group-${groupKey}`}
                  className={cn(
                    "grid overflow-hidden transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none",
                    groupOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                  )}
                >
                <ul className="min-h-0 space-y-0.5">
                  {visibleSubs.map((sub) => {
                    const SubIcon = sub.icon;
                    const isActiveSub = sub.id === activeSubFeature;
                    const badgeCount = badges[sub.id] ?? 0;
                    return (
                      <li key={sub.id}>
                        <button
                          type="button"
                          aria-current={isActiveSub ? "page" : undefined}
                          onClick={() => {
                            setSubFeature(sub.id);
                            onCloseMobile?.();
                          }}
                          className={cn(
                            "relative flex min-h-10 w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-semibold transition-colors",
                            isActiveSub
                              ? "bg-neon-lime-soft text-brand"
                              : "text-muted hover:bg-surface2 hover:text-ink active:bg-surface2/80"
                          )}
                        >
                          {isActiveSub && (
                            <span
                              className="absolute inset-y-1.5 start-0 w-0.5 rounded-full bg-brand"
                              aria-hidden
                            />
                          )}
                          <SubIcon
                            size={14}
                            strokeWidth={isActiveSub ? 2.4 : 2}
                            className="shrink-0"
                          />
                          <span className="min-w-0 flex-1 truncate text-start">{sub.label}</span>
                          {badgeCount > 0 && (
                            <span
                              className="grid min-w-5 shrink-0 place-items-center rounded-full bg-danger px-1.5 py-0.5 text-xs font-bold tabular-nums text-white"
                              title={`${badgeCount} بانتظار المراجعة`}
                            >
                              {badgeCount > 99 ? "99+" : badgeCount}
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
                </div>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* ── Footer ── */}
      <div className="space-y-2 border-t border-line p-3">
        <Link
          href="/courses"
          onClick={onCloseMobile}
          title="عرض المنصة كما يراها الطالب"
          aria-label="عرض المنصة كما يراها الطالب"
          className={cn(
            "flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm font-bold text-muted transition-colors hover:border-brand/40 hover:text-ink",
            isRail && "justify-center px-0"
          )}
        >
          <ExternalLink size={14} className="shrink-0 text-brand" />
          {!isRail && <span>عرض المنصة</span>}
        </Link>

        {!isRail && (
          <div className="hidden items-center justify-between rounded-xl bg-surface2 px-3 py-2 text-xs font-medium text-muted sm:flex">
            <span className="inline-flex items-center gap-1.5">
              <Command size={12} className="text-brand" />
              أوامر سريعة
            </span>
            <kbd
              dir="ltr"
              className="rounded-md border border-line bg-surface px-1.5 py-0.5 font-mono text-xs"
            >
              Ctrl K
            </kbd>
          </div>
        )}

        {/* Actor identity + logout */}
        <div
          className={cn(
            "flex items-center gap-2.5 rounded-xl border border-line bg-surface2 p-2.5",
            isRail && "justify-center p-2"
          )}
        >
          <div className="grid size-9 shrink-0 place-items-center rounded-full bg-brand/15 font-brand text-sm font-bold text-brand ring-1 ring-brand/30">
            {initials}
          </div>
          {!isRail && (
            <>
              <div className="min-w-0 flex-1 leading-tight">
                <p className="truncate text-sm font-extrabold text-ink">{actorName}</p>
                <p className="text-xs font-medium text-muted">{roleLabel}</p>
              </div>
              <button
                type="button"
                onClick={logout}
                title="تسجيل الخروج"
                aria-label="تسجيل الخروج"
                className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg text-muted transition-colors hover:bg-danger/10 hover:text-danger"
              >
                <LogOut size={14} className="-scale-x-100" />
              </button>
            </>
          )}
        </div>
      </div>
    </aside>
  );
}
