import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

const isPublicRoute = createRouteMatcher([
  "/",
  "/welcome",
  "/connect",
  "/reports-site/(.*)",
  "/explore",
  "/explore/learn",
  "/explore/report",
  "/login",
  "/signup",
  "/sign-in(.*)",
  "/sign-up(.*)",
]);

const isStaticAsset = createRouteMatcher([
  "/_next/(.*)",
  "/favicon.ico",
  "/sw.js",
  "/manifest.json",
  "/icons/(.*)",
  "/robots.txt",
  "/sitemap.xml",
  "/(.*)\\.(css|js|map|woff|woff2|png|jpg|jpeg|svg|ico|webp|json)",
]);

export default clerkMiddleware(async (auth, req) => {
  if (isStaticAsset(req)) return;
  // The Learn gateway checks auth() itself and returns a JSON 401.
  if (req.nextUrl.pathname.startsWith("/api/learning/")) return;
  if (!isPublicRoute(req)) {
    // Use the first-party form so a saved report link returns to its date.
    if (req.method === "GET" && !req.nextUrl.pathname.startsWith("/api/")) {
      const form = new URL("/sign-in", req.url);
      const destination = req.nextUrl.pathname + req.nextUrl.search;
      form.searchParams.set("redirect_url", destination.startsWith("//") ? "/learn" : destination);
      await auth.protect({ unauthenticatedUrl: form.href });
    } else {
      await auth.protect();
    }
  }
});

// Public samples have no session or account data.
export const config = {
  matcher: ["/((?!$|welcome$|connect$|reports-site/|sw[.]js$|icon[.]svg$|manifest[.]json$|favicon[.]ico$|icons/|explore$|explore/learn$|explore/report$|_next/static/|_next/image).*)"],
};
