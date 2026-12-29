import { currentAccount } from "@/lib/auth-server";
import { learningRequest } from "@/lib/applied";
import { NextRequest } from "next/server";

export const maxDuration = 30;
async function handle(req: NextRequest, context: { params: Promise<{ resource: string }> }) {
  const account = await currentAccount();
  const expected = req.headers.get("x-reports-account");
  if (!account || ((req.method === "POST" || expected) && account.authId !== expected)) return Response.json({ error: "Sign in to open your curriculum." }, { status: 401 });
  const { resource } = await context.params;
  const write = req.method === "POST";
  if (!(write ? ["workspace", "keys", "graph"] : ["workspace", "summary"]).includes(resource))
    return Response.json({ error: "Unknown request." }, { status: 404 });
  if (write && req.headers.get("origin") !== req.nextUrl.origin)
    return Response.json({ error: "Origin mismatch." }, { status: 403 });
  if (!process.env.APPLIED_ISSUER_KEY)
    return Response.json({ error: "Applied IQ has not been configured for this workspace." }, { status: 503 });
  if (write && req.headers.get("content-type")?.split(";")[0].trim() !== "application/json")
    return Response.json({ error: "Expected JSON." }, { status: 415 });
  const raw = write ? await req.text() : "";
  if (Buffer.byteLength(raw) > 262144)
    return Response.json({ error: "Import is too large. Split your curriculum by phase." }, { status: 413 });
  let data: unknown;
  if (write) {
    try {
      data = JSON.parse(raw);
    } catch {
      return Response.json({ error: "Invalid JSON." }, { status: 400 });
    }
    if (!data || typeof data !== "object" || Array.isArray(data))
      return Response.json({ error: "Expected an object." }, { status: 400 });
  }
  try {
    const res = await learningRequest(account.externalId, resource, data);
    if (!res.headers.get("content-type")?.includes("application/json"))
      throw Error("Invalid upstream response");
    return new Response(res.body, {
      status: res.status,
      headers: { "Content-Type": "application/json", "Cache-Control": "private, no-store" },
    });
  } catch {
    return Response.json(
      { error: "Could not reach Applied IQ. Refresh before trying again." },
      { status: 503 },
    );
  }
}
export { handle as GET, handle as POST };
