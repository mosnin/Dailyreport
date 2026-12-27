import { createClient, type GenericCtx } from "@convex-dev/better-auth";
import { convex } from "@convex-dev/better-auth/plugins";
import { betterAuth } from "better-auth/minimal";
import { verification } from "./login";
export { signInMethod } from "./login";
import { components } from "./_generated/api";
import type { DataModel } from "./_generated/dataModel";
import { env } from "./_generated/server";
import authConfig from "./auth.config";

export const authComponent = createClient<DataModel>(components.betterAuth);

export function createAuth(ctx: GenericCtx<DataModel>) {
  const origin = new URL(env.SITE_URL).origin;
  if (env.BETTER_AUTH_SECRET.length < 32) throw new Error("Set a strong BETTER_AUTH_SECRET in Convex.");
  return betterAuth({
    appName: "Reports",
    baseURL: origin,
    trustedOrigins: [origin],
    secret: env.BETTER_AUTH_SECRET,
    database: authComponent.adapter(ctx),
    account: { encryptOAuthTokens: true },
    rateLimit: { enabled: true, storage: "database", window: 60, max: 100 },
    plugins: [
      verification(),
      convex({
        authConfig,
        jwt: {
          expirationSeconds: 300,
          // The profile comes directly from the verified session in users.ensure.
          definePayload: () => ({}),
        },
      }),
    ],
  });
}
