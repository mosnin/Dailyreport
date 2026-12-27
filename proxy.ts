import { NextResponse, type NextRequest } from "next/server";

// Only carry the requested destination. The protected server layout verifies
// the session and Convex independently checks ownership on each data access.
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set("x-reports-path", request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.next({ request: { headers } });
}
export const config = {
  matcher: ["/((?!$|welcome$|connect$|reports-site/|api/|mcp$|_next/|.*\\..*).*)"],
};
