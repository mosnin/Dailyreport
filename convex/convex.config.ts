import { defineApp } from "convex/server";
import { v } from "convex/values";
import betterAuth from "@convex-dev/better-auth/convex.config.js";

const app = defineApp({
  env: {
    BETTER_AUTH_SECRET: v.string(),
    SITE_URL: v.string(),
    AGENTMAIL_API_KEY: v.optional(v.string()),
    AGENTMAIL_INBOX_ID: v.optional(v.string()),
    REPORTS_IDP_CLIENT_ID: v.optional(v.string()),
    REPORTS_IDP_CLIENT_SECRET: v.optional(v.string()),
    REPORTS_IDP_ISSUER: v.optional(v.string()),
    RESEND_API_KEY: v.optional(v.string()),
    RESEND_FROM_ADDRESS: v.optional(v.string()),
    ACCOUNT_IMPORT_PENDING: v.optional(v.string()),
    CREEM_WEBHOOK_SECRET: v.optional(v.string()),
    LOCAL_AUTH_MAILBOX: v.optional(v.string()),
  },
});
app.use(betterAuth);
export default app;
