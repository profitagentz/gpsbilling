import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Proxy replaces middleware in Next.js 16+.
 * Checks for the NextAuth session cookie and redirects unauthenticated
 * users away from the /dashboard and /print routes.
 * 
 * We intentionally avoid importing auth/db modules here to keep the
 * proxy lightweight and free of native Node module dependencies.
 */
export function proxy(request: NextRequest) {
  const sessionCookie =
    request.cookies.get("authjs.session-token") ||
    request.cookies.get("__Secure-authjs.session-token");

  if (!sessionCookie) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("callbackUrl", request.nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  // /print holds the standalone receipt documents the dashboard prints from.
  matcher: ["/dashboard/:path*", "/print/:path*"],
};
