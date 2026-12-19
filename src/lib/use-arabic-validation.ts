"use client";

import { useEffect } from "react";

/**
 * Native form validation speaks the browser's language, not the page's:
 * <html lang="ar"> does not change "Please fill out this field". This listener
 * catches every invalid field on the page and answers with our own Arabic
 * sentence in the same bubble, then clears it as soon as the field is typed in.
 *
 * One hook per app shell — every form inside it is covered, including forms
 * added later, because it listens on the document.
 */
export function useArabicValidation() {
  useEffect(() => {
    const labelOf = (el: HTMLElement): string => {
      const direct =
        el.getAttribute("aria-label") ||
        el.getAttribute("placeholder") ||
        el.closest("label")?.textContent?.trim() ||
        (el as HTMLInputElement).labels?.[0]?.textContent?.trim() ||
        "";
      return direct.replace(/\s+/g, " ").slice(0, 40);
    };

    const onInvalid = (event: Event) => {
      const el = event.target as HTMLInputElement | null;
      if (!el || typeof el.setCustomValidity !== "function") return;
      if (el.validity?.customError) return; // already ours, let it show
      event.preventDefault();
      const label = labelOf(el);
      const message =
        el.validity?.valueMissing
          ? label
            ? `اكتب «${label}» الأول`
            : "الحقل ده مطلوب"
          : el.validity?.typeMismatch || el.validity?.badInput
            ? label
              ? `«${label}» مش في الشكل الصح`
              : "القيمة مش في الشكل الصح"
            : label
              ? `راجع «${label}»`
              : "راجع الحقل ده";
      el.setCustomValidity(message);
      el.reportValidity();
      el.addEventListener("input", () => el.setCustomValidity(""), { once: true });
    };

    document.addEventListener("invalid", onInvalid, true);
    return () => document.removeEventListener("invalid", onInvalid, true);
  }, []);
}
