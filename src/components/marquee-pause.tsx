"use client";

import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";

/**
 * WCAG 2.2.2 — anything that moves by itself for more than five seconds needs a
 * way to stop it. Both home-page banners (the equation strip and the learning
 * pipeline) scrolled forever with no control: the only pause was a mouse hover,
 * which a phone or a keyboard user never gets.
 *
 * The state lives on <html data-motion>, so one control stops every marquee on
 * the page and the choice survives a reload.
 */
const EVENT = "dros:motion";

function readMotion(): boolean {
  if (typeof document === "undefined") return false;
  return document.documentElement.dataset.motion === "paused";
}

export function MarqueePauseButton({ className = "" }: { className?: string }) {
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    setPaused(readMotion());
    const sync = () => setPaused(readMotion());
    window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, []);

  const toggle = () => {
    const next = !readMotion();
    if (next) document.documentElement.dataset.motion = "paused";
    else delete document.documentElement.dataset.motion;
    try {
      window.localStorage.setItem("dros:motion", next ? "paused" : "running");
    } catch {
      /* private mode */
    }
    window.dispatchEvent(new Event(EVENT));
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={paused}
      aria-label={paused ? "تشغيل حركة الشريط" : "إيقاف حركة الشريط"}
      className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full border border-line bg-surface px-3 text-xs font-ui font-semibold text-ink shadow-sm transition hover:border-brand hover:text-brand ${className}`}
    >
      {paused ? <Play size={14} aria-hidden /> : <Pause size={14} aria-hidden />}
      <span>{paused ? "تشغيل" : "إيقاف"}</span>
    </button>
  );
}
