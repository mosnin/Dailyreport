import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getSessionCookie } from "better-auth/cookies";
import { convexBetterAuthNextJs } from "@convex-dev/better-auth/nextjs";
import { fetchMutation, fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { destination } from "./destination";

const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
export const convexSiteUrl = process.env.NEXT_PUBLIC_CONVEX_SITE_URL ||
  (convexUrl?.endsWith(".convex.cloud") ? convexUrl.replace(/\.cloud$/, ".site") : undefined);

// Public marketing and examples can also be built without a deployment.
export const authServer = convexUrl && convexSiteUrl
  ? convexBetterAuthNextJs({ convexUrl, convexSiteUrl })
  : null;

export const sessionToken = cache(async () => {
  if (!getSessionCookie(await headers()) || !authServer) return null;
  return (await authServer.getToken()) || null;
});

export const currentAccount = cache(async () => {
  const token = await sessionToken();
  if (!token) return null;
  const user = (await fetchQuery(api.users.current, {}, { token })) ??
    (await fetchMutation(api.users.ensure, {}, { token }));
  if (!user?.authId) return null;
  return {
    user,
    token,
    // Keep the original pseudonymous learning subject and Composio connections.
    externalId: user.clerkId ?? user.authId,
    authId: user.authId,
  };
});

export async function requireAccount() {
  const account = await currentAccount();
  if (!account) {
    const next = destination((await headers()).get("x-reports-path"));
    const link = await sessionToken() ? "&pending=1" : "";
    redirect("/sign-in?redirect_url=" + encodeURIComponent(next) + link);
  }
  return account;
}
