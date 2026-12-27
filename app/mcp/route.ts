import { agentRequest } from "@/lib/private/operations";
import { hostedRecords, convexSiteUrl } from "@/lib/auth-server";
import { serveMcp } from "@/lib/mcp";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  return serveMcp(request, convexSiteUrl, hostedRecords ? agentRequest : undefined);
}

export function GET() {
  return new Response(null, { status: 405, headers: { Allow: "POST" } });
}
export const DELETE = GET;
