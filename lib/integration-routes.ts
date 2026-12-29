import { fetchAction } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { currentAccount, hostedRecords } from "@/lib/auth-server";
import { providerAction } from "@/lib/private/operations";
import { z } from "zod";
import { tools } from "@/lib/composio";

const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
const result = (value: unknown, status = 200) => Response.json(value, { status, headers });
const request = z.object({ platform: z.enum(tools), from: z.enum(["projects", "settings"]) }).strict();
const syncRequest = z.object({ platform: z.enum(["clickup", "trello"]) }).strict();
const callback = z.object({
  status: z.literal("success"),
  tool: z.enum(tools),
  attempt: z.string().uuid(),
  connected_account_id: z.string().min(1).max(200),
});

function isSameOrigin(req: Request) {
  const origin = new URL(process.env.SITE_URL!).origin;
  return (
    req.headers.get("origin") === origin &&
    req.headers.get("content-type")?.split(";")[0] === "application/json"
  );
}

export async function begin(req: Request) {
  const account = await currentAccount();
  if (!account) return result(null, 401);
  if (req.method !== "POST") return result(null, 405);
  if (req.headers.get("x-reports-account") !== account.authId || !isSameOrigin(req)) return result(null, 403);
  const parsed = request.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return result(null, 400);
  if (!process.env.COMPOSIO_API_KEY && hostedRecords) return result(null, 503);
  try {
    const args = { userId: account.user._id, ...parsed.data };
    const link = hostedRecords
      ? await providerAction(account.authId, "begin", args)
      : await fetchAction(api.integrations.begin, args, { token: account.token });
    return result(link);
  } catch {
    return result(null, 502);
  }
}

function returnTo(path: string) {
  return new Response(null, {
    status: 303,
    headers: { ...headers, Location: new URL(path, process.env.SITE_URL!).href },
  });
}
export async function complete(req: Request) {
  const account = await currentAccount();
  if (!account) return returnTo("/sign-in?redirect_url=%2Fsettings");
  const parsed = callback.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!parsed.success) return returnTo("/settings?connection=retry");
  try {
    const { tool: platform, attempt: nonce, connected_account_id: connectionId } = parsed.data;
    const args = { userId: account.user._id, platform, nonce, connectionId };
    const page = hostedRecords
      ? await providerAction(account.authId, "complete", args)
      : await fetchAction(api.integrations.complete, args, { token: account.token });
    return returnTo((page === "projects" ? "/projects" : "/settings") + "?connection=" + platform);
  } catch {
    return returnTo("/settings?connection=retry");
  }
}

export async function sync(req: Request) {
  const account = await currentAccount();
  if (!account) return result(null, 401);
  if (req.headers.get("x-reports-account") !== account.authId || !isSameOrigin(req)) return result(null, 403);
  const body = await req.json().catch(() => null);
  if (body && typeof body === "object" && Object.hasOwn(body, "connectionId")) return result(null, 403);
  const parsed = syncRequest.safeParse(body);
  if (!parsed.success) return result(null, 400);
  try {
    const args = { userId: account.user._id, ...parsed.data };
    const data = hostedRecords
      ? await providerAction(account.authId, "projects", args)
      : await fetchAction(api.integrations.projects, args, { token: account.token });
    if (data.status === "disconnected") return result(null, 403);
    if (data.status !== "ok") return result(null, 502);
    return result({ created: data.created, updated: data.updated });
  } catch {
    return result(null, 502);
  }
}
