import { sendSignInCode, emailReady } from "./delivery";
import { emailOTP } from "better-auth/plugins/email-otp";

// Only the separate Convex deployment requires emailed codes. Reports'
// private backend uses Better Auth passwords, even without a mail service.
export function signInMethod(): "email" | "unavailable" {
  return emailReady() ? "email" : "unavailable";
}

export function verification(deliver: typeof sendSignInCode = sendSignInCode) {
  return emailOTP({
    storeOTP: "hashed",
    expiresIn: 300,
    allowedAttempts: 3,
    async sendVerificationOTP({ email, otp, type }) {
      if (type !== "sign-in") throw new Error("Use a sign-in code.");
      await deliver(email, otp);
    },
  });
}
