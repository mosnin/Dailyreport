import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

const isPublicRoute = createRouteMatcher(["/", "/explore", "/explore/learn", "/sign-in(.*)", "/sign-up(.*)"]);

const isStaticAsset = createRouteMatcher([
  "/_next/(.*)",
  "/iq-assets/_next/static/(.*)",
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
    await auth.protect();
  }
});

// The sample contains no account components or personal data. Public, cacheable
// Learn assets also need to work without a Clerk browser session.
export const config = {
  matcher: ["/((?!explore$|explore/learn$|iq-assets/_next/static/|_next/static/|_next/image).*)"],
};
