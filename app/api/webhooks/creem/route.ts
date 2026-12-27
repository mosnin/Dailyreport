import { convexSiteUrl } from "@/lib/auth-server";

// Preserve the existing callback URL. Convex verifies the original bytes before
// passing the event to a private mutation. No user cookies travel with it.
export async function POST(request: Request) {
  if (!convexSiteUrl) return new Response(null, { status: 503 });
  const signature = request.headers.get("creem-signature");
  if (!signature) return new Response(null, { status: 401 });
  const result = await fetch(convexSiteUrl + "/billing/creem", {
    method: "POST",
    headers: { "Content-Type": "application/json", "creem-signature": signature },
    body: await request.arrayBuffer(),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(20000),
  });
  return Response.json({ received: result.ok }, { status: result.status });
}
