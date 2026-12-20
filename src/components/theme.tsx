"use client";

import { Moon, Sun, Sparkles } from "lucide-react";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

const THEME_STORAGE_KEY = "dros-theme";
const THEME_CHANGE_EVENT = "dros-theme-change";

function subscribeTheme(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(THEME_CHANGE_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(THEME_CHANGE_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function getThemeSnapshot(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "light") return false;
    if (stored === "dark") return true;
    return document.documentElement.classList.contains("dark");
  } catch {
    return true;
  }
}

function getThemeServerSnapshot(): boolean {
  return true;
}

const emptySubscribe = () => () => {};

export function useIsMounted() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

/**
 * Direct DOM Theme Applier function.
 * Explicitly toggles `.dark` class and `data-theme` on document.documentElement,
 * and adjusts document.body and colorScheme.
 */
export function applyThemeDirectly(isDark: boolean) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const body = document.body;

  if (isDark) {
    root.classList.add("dark");
    root.setAttribute("data-theme", "dark");
    root.style.colorScheme = "dark";
    if (body) {
      body.classList.add("dark");
    }
  } else {
    root.classList.remove("dark");
    root.setAttribute("data-theme", "light");
    root.style.colorScheme = "light";
    if (body) {
      body.classList.remove("dark");
    }
  }
}

/**
 * High-fidelity theme toggle button that explicitly toggles the `.dark` class
 * on document.documentElement with smooth rotation and fade transition animations.
 */
export function ThemeToggle({ className }: { className?: string; showLabel?: boolean; variant?: string }) {
  // The reference student header carries a dark-mode switch. The dark tokens
  // for the student workspace already exist (html.dark .student-skin) and the
  // boot script in the root layout applies a stored choice before paint, so
  // this control only has to flip the class and remember it.
  const mounted = useIsMounted();
  const [dark, setDark] = useState(false);

  useEffect(() => {
    try {
      setDark(document.documentElement.classList.contains("dark"));
    } catch {
      /* no document */
    }
  }, []);

  function toggle() {
    const next = !dark;
    setDark(next);
    applyThemeDirectly(next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next ? "dark" : "light");
    } catch {
      /* storage unavailable */
    }
    window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
  }

  if (!mounted) {
    return <span className={cn("size-10 rounded-[12px] sm:size-11", className)} aria-hidden />;
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={dark}
      aria-label={dark ? "تشغيل الوضع الداكن" : "إيقاف الوضع الداكن"}
      title={dark ? "تشغيل الوضع الداكن" : "إيقاف الوضع الداكن"}
      className={cn(
        "grid place-items-center rounded-[12px] border border-line bg-surface2 text-muted transition-colors hover:border-brand hover:text-ink",
        className,
      )}
    >
      {dark ? <Sun size={17} /> : <Moon size={17} />}
    </button>
  );
}
