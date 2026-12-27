import { genericOAuth } from "better-auth/plugins/generic-oauth";
import { deliver, emailReady, loopback } from "./delivery";
import { emailOTP } from "better-auth/plugins/email-otp";
import { env } from "./_generated/server";

export function signInMethod(): "email" | "provider" | "unavailable" {
  if (emailReady()) return "email";
  if (
    env.REPORTS_IDP_CLIENT_ID &&
    env.REPORTS_IDP_CLIENT_SECRET &&
    env.REPORTS_IDP_ISSUER
  )
    return "provider";
  return "unavailable";
}

// Temporary verified identity source while a dedicated sender is being set up.
// Only Better Auth issues sessions. Setting a sender turns this bridge off.
function hostedVerification() {
  const issuer = new URL(env.REPORTS_IDP_ISSUER!);
  const local =
    !process.env.VERCEL && loopback(env.SITE_URL) && loopback(issuer.origin);
  if (issuer.protocol !== "https:" && !local)
    throw new Error("Use an HTTPS identity provider");
  return genericOAuth({
    config: [
      {
        providerId: "reports",
        name: "Reports",
        discoveryUrl: issuer.origin + "/.well-known/openid-configuration",
        clientId: env.REPORTS_IDP_CLIENT_ID!,
        clientSecret: env.REPORTS_IDP_CLIENT_SECRET!,
        scopes: ["openid", "profile", "email"],
        pkce: true,
        requireIdTokenVerification: true,
        tokenEndpointAuth: { method: "client_secret_basic" },
        mapProfileToUser(profile) {
          if (profile.emailVerified !== true || !profile.email || !profile.sub)
            throw new Error("Verify your primary email before signing in");
          return { name: profile.name || profile.email.split("@")[0] };
        },
      },
    ],
  });
}

export function verification() {
  return signInMethod() === "provider"
    ? hostedVerification()
    : emailOTP({
        storeOTP: "hashed",
        expiresIn: 300,
        allowedAttempts: 3,
        async sendVerificationOTP({ email, otp, type }) {
          if (type !== "sign-in") throw new Error("Use a sign-in code.");
          await deliver(
            {
              to: email,
              subject: "Your Reports sign-in code",
              text: `Enter ${otp} in Reports to continue. This code expires in 5 minutes. If you didn't request it, ignore this email.`,
            },
            true,
          );
        },
      });
}
