"use client";

import { useCallback, useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";

const STORAGE_KEY = "dros-theme";
const SKIN_SELECTOR = "[data-admin-skin]";

/**
 * Dark-mode switch for the admin workspace only.
 *
 * It flips `data-theme` on the `.admin-skin` wrapper (the dark palette lives on
 * that attribute in admin-skin.css), so nothing outside the panel — public
 * pages, the student dashboard — changes with it. The button reads the live
 * attribute through a MutationObserver instead of mirroring it in state.
 */
function subscribe(onChange: () => void) {
  if (typeof document === "undefined") return () => {};
  const root = document.querySelector(SKIN_SELECTOR);
  if (!root) return () => {};
  const observer = new MutationObserver(onChange);
  observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

function getSnapshot(): boolean {
  if (typeof document === "undefined") return false;
  return document.querySelector(SKIN_SELECTOR)?.getAttribute("data-theme") === "dark";
}

function getServerSnapshot(): boolean {
  return false;
}

export function AdminThemeToggle() {
  const dark = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const toggle = useCallback(() => {
    const root = document.querySelector<HTMLElement>(SKIN_SELECTOR);
    if (!root) return;
    const next = root.getAttribute("data-theme") !== "dark";
    root.setAttribute("data-theme", next ? "dark" : "light");
    try {
      localStorage.setItem(STORAGE_KEY, next ? "dark" : "light");
    } catch {
      /* storage unavailable */
    }
  }, []);

  return (
    <button
      type="button"
      onClick={toggle}
      className="admin-theme-btn"
      aria-label={dark ? "التبديل إلى الوضع الفاتح" : "التبديل إلى الوضع الداكن"}
      title={dark ? "الوضع الفاتح" : "الوضع الداكن"}
      aria-pressed={dark}
    >
      {dark ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  );
}
