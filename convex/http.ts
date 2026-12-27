import { httpRouter } from "convex/server";
import { creem } from "./subscriptions";
import { authComponent, createAuth } from "./auth";
import { internal } from "./_generated/api";
import { httpAction } from "./_generated/server";

const http = httpRouter();
authComponent.registerRoutesLazy(http, createAuth);
http.route({ path: "/billing/creem", method: "POST", handler: creem });

// Accept bearer credentials only in the HTTP header. Convex function
// arguments and the database contain a digest, never the Reports token.
const agent = httpAction(async (ctx, request) => {
  const headers = { "Cache-Control": "private, no-store" };
  const token = request.headers.get("authorization")?.match(/^Bearer (rq_[a-zA-Z0-9_-]{43})$/i)?.[1];
  if (!token) return new Response(null, { status: 401, headers });
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  const digest = Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, "0")).join("");
  const body = request.method === "POST" ? await request.text() : undefined;
  if (body && new TextEncoder().encode(body).length > 262144)
    return new Response(null, { status: 413, headers });
  const result = await ctx.runMutation(internal.agentKeys.invoke, { digest, body });
  return Response.json(result.data, { status: result.status, headers });
});
http.route({ path: "/agent", method: "GET", handler: agent });
http.route({ path: "/agent", method: "POST", handler: agent });
export default http;
