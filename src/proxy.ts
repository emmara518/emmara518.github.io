import { NextResponse, type NextRequest } from "next/server";

/**
 * Edge caching for anonymous visitors on the public marketing/catalog pages.
 *
 * The root layout reads the session to decide what the header shows, which
 * makes every page dynamic. Anonymous visitors get the same HTML every time,
 * so we let the CDN keep it for a minute and serve stale for five while it
 * revalidates. Signed-in visitors and anything with a session cookie are never
 * cached. Content edits appear within a minute.
 */
// Only the landing pages. Course detail pages can 404 or change per course,
// so caching them at the edge served a stale 200 for a missing course.
const CACHEABLE = [/^\/$/, /^\/courses$/];

/* Private areas. The server layouts still decide everything — role, temporary
   passwords, enrollment — but their `redirect()` runs after streaming starts, so
   an anonymous request for /dashboard answered 200 with the login page and a
   one-second meta refresh instead of a redirect. Guarding the prefix here makes
   it a real 307 before any page code runs. */
const PRIVATE = [/^\/dashboard(\/|$)/, /^\/welcome(\/|$)/, /^\/notifications(\/|$)/, /^\/parent(\/|$)/, /^\/admin(\/|$)/];

export function proxy(request: NextRequest) {
  const response = NextResponse.next();
  const { pathname } = request.nextUrl;

  if (request.method !== "GET") return response;

  const signedIn = request.cookies.has("dros_session") || request.cookies.has("session");

  if (!signedIn && PRIVATE.some((re) => re.test(pathname))) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(pathname)}`;
    return NextResponse.redirect(url, 307);
  }
  const isCacheable = CACHEABLE.some((re) => re.test(pathname));

  if (isCacheable && !signedIn) {
    // Next writes its own `cache-control: private, no-store` on dynamically
    // rendered pages and that wins over anything set here. The CDN-specific
    // headers are the ones the edge actually obeys, so set both: the browser
    // still revalidates, the CDN keeps a copy for a minute and serves stale
    // for five while it refreshes.
    response.headers.set("CDN-Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
    response.headers.set("Vercel-CDN-Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
  } else {
    response.headers.set("CDN-Cache-Control", "private, no-store");
    response.headers.set("Vercel-CDN-Cache-Control", "private, no-store");
  }
  return response;
}

export const config = {
  matcher: [
    "/",
    "/courses",
    "/courses/:path*",
    "/dashboard/:path*",
    "/welcome/:path*",
    "/notifications/:path*",
    "/parent/:path*",
    "/admin/:path*",
  ],
};
