"use client";

import { useEffect, useState } from "react";
import { SiteHeader } from "./site-header";

type HeaderUser = { name: string; role: string } | null;

/**
 * Resolves the session in the browser instead of in the root layout.
 *
 * Reading cookies in the layout made every page dynamic, which kept the CDN
 * from caching the public pages at all. Here the marketing pages render as
 * static HTML and the header fills in a moment later; until it does it shows a
 * neutral placeholder, never the signed-out buttons.
 */
export function HeaderSession() {
  const [user, setUser] = useState<HeaderUser>(null);
  const [pending, setPending] = useState(true);
  /* Null until mounted. The homepage has its own header, and reading the route
     with usePathname during a static prerender returns nothing useful, so the
     fixed site header was baked into the homepage's cached HTML and sat on top
     of the page's own bar, swallowing clicks on «دخول الطالب». Deciding in the
     browser keeps the header out of the static HTML entirely. */
  const [pathname, setPathname] = useState<string | null>(null);

  useEffect(() => {
    setPathname(window.location.pathname);
  }, []);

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

  if (pathname === null || pathname === "/") return null;
  return <SiteHeader user={user as never} pending={pending} />;
}
