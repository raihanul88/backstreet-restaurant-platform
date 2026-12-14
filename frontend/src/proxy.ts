import { NextResponse, type NextRequest } from "next/server";

// Optimistic check only: staff pages need the session cookie. The Go API verifies the JWT
// on every request, so this just avoids flashing a protected page to logged-out visitors.
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/staff") && pathname !== "/staff/login" && !request.cookies.has("bs_staff")) {
    const url = request.nextUrl.clone();
    url.pathname = "/staff/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/staff/:path*"],
};
