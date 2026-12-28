import { defineApp } from "convex/server";
import { v } from "convex/values";
import betterAuth from "@convex-dev/better-auth/convex.config.js";

const app = defineApp({
  env: {
    BETTER_AUTH_SECRET: v.string(),
    SITE_URL: v.string(),
    REPORTS_EMAIL_PROVIDER: v.optional(
      v.union(v.literal("loops"), v.literal("smtp2go"), v.literal("postmark")),
    ),
    LOOPS_API_KEY: v.optional(v.string()),
    LOOPS_OTP_SIGNIN_TRANSACTIONAL_ID: v.optional(v.string()),
    LOOPS_WEEKLY_DIGEST_TRANSACTIONAL_ID: v.optional(v.string()),
    LOOPS_WEEKLY_REMINDER_TRANSACTIONAL_ID: v.optional(v.string()),
    REPORTS_FROM_ADDRESS: v.optional(v.string()),
    SMTP2GO_API_KEY: v.optional(v.string()),
    POSTMARK_SERVER_TOKEN: v.optional(v.string()),
    REPORTS_IDP_CLIENT_ID: v.optional(v.string()),
    REPORTS_IDP_CLIENT_SECRET: v.optional(v.string()),
    REPORTS_IDP_ISSUER: v.optional(v.string()),
    ACCOUNT_IMPORT_PENDING: v.optional(v.string()),
    CREEM_WEBHOOK_SECRET: v.optional(v.string()),
    LOCAL_AUTH_MAILBOX: v.optional(v.string()),
  },
});
app.use(betterAuth);
export default app;
