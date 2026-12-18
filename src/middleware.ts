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
const CACHEABLE = [/^\/$/, /^\/courses(\/.*)?$/];

export function middleware(request: NextRequest) {
  const response = NextResponse.next();
  const { pathname } = request.nextUrl;

  if (request.method !== "GET") return response;

  const signedIn = request.cookies.has("dros_session") || request.cookies.has("session");
  const isCacheable = CACHEABLE.some((re) => re.test(pathname));

  if (isCacheable && !signedIn) {
    response.headers.set("cache-control", "public, s-maxage=60, stale-while-revalidate=300");
  } else {
    response.headers.set("cache-control", "private, no-store, max-age=0");
  }
  return response;
}

export const config = {
  matcher: ["/", "/courses", "/courses/:path*"],
};
