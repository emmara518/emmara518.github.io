"use client";

import { useArabicValidation } from "@/lib/use-arabic-validation";

/**
 * Mounts the Arabic validation listener for the whole site.
 *
 * It was wired into the admin console only, so every student-facing form —
 * login, register, forgot password, checkout — still answered with the
 * browser's own English "Please fill out this field".
 */
export function ArabicValidationBoot() {
  useArabicValidation();
  return null;
}
