import { NextResponse, type NextRequest } from "next/server";

/**
 * No page is cached at the edge.
 *
 * This used to keep `/` and `/courses` for anonymous visitors at
 * `s-maxage=60, stale-while-revalidate=300`. That cache outlives a deployment:
 * a fetch, a link preview or a crawler could be served an older build's HTML
 * while a browser got the current one — exactly what happened to the landing
 * page. The public pages render per request now (`force-dynamic`), and the CDN
 * headers say so instead of advertising a copy that may be out of date.
 */

/* Private areas. The server layouts still decide everything — role, temporary
   passwords, enrollment — but their `redirect()` runs after streaming starts, so
   an anonymous request for /dashboard answered 200 with the login page and a
   one-second meta refresh instead of a redirect. Guarding the prefix here makes
   it a real 307 before any page code runs. */
/* `/welcome` is public: it is a landing screen a visitor can open, and the gates
   measured it as one. Only the signed-in areas below are guarded. */
const PRIVATE = [/^\/dashboard(\/|$)/, /^\/notifications(\/|$)/, /^\/parent(\/|$)/, /^\/admin(\/|$)/];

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
  // The CDN-specific headers are the ones the edge obeys, so they are set on
  // every response, not only on the ones Next already marks private.
  response.headers.set("CDN-Cache-Control", "private, no-store");
  response.headers.set("Vercel-CDN-Cache-Control", "private, no-store");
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
