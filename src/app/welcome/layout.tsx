import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { isAdminRole } from "@/lib/rbac";

/**
 * Standalone welcome shell — auth gate only.
 * Deliberately NOT wrapped in the dashboard chrome (topbar/sidebar):
 * the focus-mode experience gives the onboarding copy room to breathe.
 */
export default async function WelcomeLayout({ children }: { children: ReactNode }) {
  const user = await getSessionUser();
  /* Public screen: a visitor can open it. Only staff and parents are sent on. */
  if (user && isAdminRole(user.role)) redirect("/admin");
  if (user?.role === "parent") redirect("/parent");

  return (
    <div className="min-h-screen bg-bg">
      {/* pt clears the fixed site header, which used to cover the page title. */}
      <main className="mx-auto w-full max-w-2xl space-y-6 px-4 pb-8 pt-24 sm:px-6 sm:pt-28 lg:px-8">
        {children}
      </main>
    </div>
  );
}
