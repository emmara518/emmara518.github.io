"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Floating WhatsApp bubble. The reference keeps it pinned bottom-start, but
 * pinned it lands on top of course text and the purchase card, so it fades out
 * while the reader scrolls and stays hidden whenever there is text underneath
 * it. It comes back as soon as the spot under it is clear.
 */
export function WhatsAppFab() {
  const ref = useRef<HTMLAnchorElement>(null);
  const [shown, setShown] = useState(true);

  useEffect(() => {
    let idle: ReturnType<typeof setTimeout> | null = null;
    let ticking = false;

    const covered = () => {
      const el = ref.current;
      if (!el) return false;
      const r = el.getBoundingClientRect();
      const hits = (q: DOMRect) =>
        !(q.right < r.left || q.left > r.right || q.bottom < r.top || q.top > r.bottom);

      // any interactive control under the bubble wins the space
      const controls = document.querySelectorAll<HTMLElement>("a,button,input,summary,select,textarea");
      for (const c of controls) {
        if (c === el || el.contains(c) || c.contains(el)) continue;
        if (c.getBoundingClientRect && hits(c.getBoundingClientRect())) return true;
      }

      // any glyph under the bubble wins too
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let node = walker.nextNode();
      while (node) {
        const text = (node.textContent || "").trim();
        if (text && !el.contains(node)) {
          const range = document.createRange();
          range.selectNodeContents(node);
          for (const q of Array.from(range.getClientRects())) {
            if (q.width > 1 && q.height > 1 && hits(q)) return true;
          }
        }
        node = walker.nextNode();
      }
      return false;
    };

    const settle = () => {
      ticking = false;
      setShown(!covered());
    };

    const onScroll = () => {
      setShown(false);
      if (idle) clearTimeout(idle);
      idle = setTimeout(() => {
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(settle);
        }
      }, 220);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (idle) clearTimeout(idle);
    };
  }, []);

  return (
    <a
      ref={ref}
      href="https://wa.me/201007890722"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="تواصل معنا على واتساب"
      className={`fixed bottom-5 left-5 z-40 grid size-14 place-items-center rounded-full bg-[#25D366] text-white shadow-lg transition-all duration-300 hover:scale-105 ${
        shown ? "opacity-100" : "pointer-events-none opacity-0"
      }`}
    >
      <svg viewBox="0 0 24 24" fill="currentColor" className="size-7" aria-hidden>
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.05-.52-.099-.148-.669-1.611-.916-2.206-.242-.579-.487-.5-.669-.51l-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.263.489 1.694.625.712.227 1.36.195 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L0 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413" />
      </svg>
    </a>
  );
}
