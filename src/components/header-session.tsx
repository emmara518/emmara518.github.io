"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { SiteHeader } from "./site-header";

type HeaderUser = { name: string; role: string } | null;

/**
 * Resolves the session in the browser instead of in the root layout.
 *
 * Reading cookies in the layout made every page dynamic, which kept the CDN
 * from caching the public pages at all. Here the header is server-rendered with
 * the signed-out links (so «أكونت جديد» and «تسجيل دخولك» are always in the
 * HTML, even before JS runs) and swaps to the account links once the session
 * resolves in the browser.
 */
/* Routes that render their own shell (DashboardShell / ParentShell / the admin
   console) must not also get the public header — /notifications was stacking
   both, one on top of the other. */
const SHELL_ROUTES = ["/dashboard", "/parent", "/admin", "/notifications"];

export function HeaderSession() {
  const pathname = usePathname();
  const [user, setUser] = useState<HeaderUser>(null);
  const [pending, setPending] = useState(true);
  useEffect(() => {
    let alive = true;
    fetch("/api/v1/auth/me", { credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!alive) return;
        const u = json?.data?.user ?? json?.user ?? null;
        setUser(u ? { name: u.name ?? "", role: u.role ?? "student" } : null);
      })
      .catch(() => {})
      .finally(() => alive && setPending(false));
    return () => {
      alive = false;
    };
  }, []);

  if (SHELL_ROUTES.some((r) => pathname === r || pathname.startsWith(r + "/"))) return null;

  return <SiteHeader user={user as never} pending={pending} />;
}
