import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getSessionCookie } from "better-auth/cookies";
import { convexBetterAuthNextJs } from "@convex-dev/better-auth/nextjs";
import { fetchMutation, fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { destination } from "./destination";

import { getIdentity } from "./private/identity";
import { lookup } from "./private/operations";

export const hostedRecords = process.env.NEXT_PUBLIC_REPORTS_BACKEND === "private";
const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
export const convexSiteUrl = process.env.NEXT_PUBLIC_CONVEX_SITE_URL ||
  (convexUrl?.endsWith(".convex.cloud") ? convexUrl.replace(/\.cloud$/, ".site") : undefined);

// Public marketing and examples can also be built without a deployment.
export const authServer = !hostedRecords && convexUrl && convexSiteUrl
  ? convexBetterAuthNextJs({ convexUrl, convexSiteUrl })
  : null;

export const sessionToken = cache(async () => {
  if (!getSessionCookie(await headers()) || !authServer) return null;
  return (await authServer.getToken()) || null;
});

export const currentAccount = cache(async () => {
  if (hostedRecords) {
    const requestHeaders = await headers();
    if (!getSessionCookie(requestHeaders)) return null;
    const person = await getIdentity(requestHeaders);
    if (!person) return null;
    const user = await lookup(person);
    return {
      user, token: "", authId: person.id, emailVerified: person.emailVerified,
      externalId: user.clerkId ?? person.id,
    };
  }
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
    emailVerified: true,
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
