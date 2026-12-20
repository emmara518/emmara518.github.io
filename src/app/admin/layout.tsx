import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { isAdminRole } from "@/lib/rbac";
import { AdminShell } from "@/components/admin/admin-shell";
import "./admin-skin.css";

export const dynamic = "force-dynamic";

/* The panel must never be indexed. robots.ts already disallows /admin, but a
   crawler that reaches the page from a link still needs to be told, and a
   noindex header is the only thing that stops an already-discovered URL. */
export const metadata = {
  robots: { index: false, follow: false, nocache: true },
};

/**
 * Applies the saved appearance before the panel paints, so a dark-mode admin
 * never sees a white flash on load. The attribute lands on the skin wrapper
 * itself — the dark tokens are scoped to it and nothing outside the panel is
 * affected.
 */
const THEME_BOOT = `try{if(localStorage.getItem("dros-theme")==="dark"){var r=document.getElementById("admin-skin");if(r){r.setAttribute("data-theme","dark");}}}catch(e){}`;

/**
 * Admin workspace shell (sidebar + topbar).
 * Signed-in non-admins are bounced to the student dashboard; anonymous visitors
 * fall through to the page's own actor resolution (existing /admin behavior).
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const sessionUser = await getSessionUser();
  if (sessionUser && !isAdminRole(sessionUser.role)) {
    redirect("/dashboard");
  }

  const actorName = sessionUser?.name ?? "مستر محمد سعيد";
  const actorRole = sessionUser?.role ?? "teacher";

  return (
    <div className="admin-skin" id="admin-skin" data-admin-skin data-theme="light">
      <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
      <AdminShell actorName={actorName} actorRole={actorRole}>
        {children}
      </AdminShell>
    </div>
  );
}
