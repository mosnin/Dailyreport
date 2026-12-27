import { createClient, type GenericCtx } from "@convex-dev/better-auth";
import { convex } from "@convex-dev/better-auth/plugins";
import { betterAuth } from "better-auth/minimal";
import { emailOTP } from "better-auth/plugins/email-otp";
import { components } from "./_generated/api";
import type { DataModel } from "./_generated/dataModel";
import { env } from "./_generated/server";
import authConfig from "./auth.config";

export const authComponent = createClient<DataModel>(components.betterAuth);

const loopback = (url: string) => ["localhost", "127.0.0.1"].includes(new URL(url).hostname);

async function sendCode(email: string, code: string) {
  const message = {
    from: env.RESEND_FROM_ADDRESS,
    to: [email],
    subject: "Your Reports sign-in code",
    text: `Enter ${code} in Reports to continue. This code expires in 5 minutes. If you didn't request it, ignore this email.`,
  };
  // A test inbox can only receive mail from a local backend and a local site.
  const inbox = env.LOCAL_AUTH_MAILBOX;
  const local = inbox && loopback(inbox) && loopback(env.SITE_URL) &&
    loopback(process.env.CONVEX_SITE_URL!);
  if (!local && (!env.RESEND_API_KEY || !message.from)) {
    throw new Error("Configure Reports email delivery in Convex.");
  }
  const headers = new Headers({ "Content-Type": "application/json" });
  if (!local) headers.set("Authorization", "Bearer " + env.RESEND_API_KEY);
  const response = await fetch(local ? inbox : "https://api.resend.com/emails", {
    method: "POST", headers, body: JSON.stringify(message), redirect: "error",
  });
  if (!response.ok) throw new Error("Could not send the sign-in code.");
}

export function createAuth(ctx: GenericCtx<DataModel>) {
  const origin = new URL(env.SITE_URL).origin;
  if (env.BETTER_AUTH_SECRET.length < 32) throw new Error("Set a strong BETTER_AUTH_SECRET in Convex.");
  return betterAuth({
    appName: "Reports",
    baseURL: origin,
    trustedOrigins: [origin],
    secret: env.BETTER_AUTH_SECRET,
    database: authComponent.adapter(ctx),
    rateLimit: { enabled: true, storage: "database", window: 60, max: 100 },
    plugins: [
      emailOTP({
        storeOTP: "hashed",
        expiresIn: 300,
        allowedAttempts: 3,
        async sendVerificationOTP({ email, otp, type }) {
          if (type !== "sign-in") throw new Error("Use a sign-in code.");
          await sendCode(email, otp);
        },
      }),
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
