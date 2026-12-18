"use client";

import { Moon, Sun, Sparkles } from "lucide-react";
import { useState, useCallback, useSyncExternalStore } from "react";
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
export function ThemeToggle(_props: { className?: string; showLabel?: boolean; variant?: string }) {
  // The platform ships one theme: light. The control is gone and nothing
  // persists a theme choice any more.
  return null;
}
