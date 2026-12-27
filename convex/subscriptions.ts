import { env, httpAction, internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import { z } from "zod";

const metadata = z.object({
  reportsUserId: z.string().optional(),
  clerkId: z.string().optional(), // Existing subscriptions created before migration.
});
const id = z.object({ id: z.string() });
const creemEvent = z.object({
  eventType: z.string(),
  metadata: metadata.nullish(),
  object: z.object({
    id: z.string().optional(),
    metadata: metadata.nullish(),
    subscription: id.nullish(),
    customer: id.nullish(),
    customer_id: z.string().nullish(),
  }),
});

export const creem = httpAction(async (ctx, request) => {
  const secret = env.CREEM_WEBHOOK_SECRET;
  if (!secret) return new Response(null, { status: 503 });
  const signature = request.headers.get("creem-signature") ?? "";
  if (!/^[0-9a-f]{64}$/i.test(signature)) return new Response(null, { status: 401 });
  const data = await request.arrayBuffer();
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const mac = Uint8Array.from(signature.match(/../g)!, hex => parseInt(hex, 16));
  if (!await crypto.subtle.verify("HMAC", key, mac, data)) return new Response(null, { status: 401 });

  let event;
  try {
    event = creemEvent.parse(JSON.parse(new TextDecoder().decode(data)));
  } catch {
    return new Response(null, { status: 400 });
  }
  const { eventType, object } = event;
  if (eventType === "checkout.completed" || eventType === "subscription.active") {
    const ref = object.metadata ?? event.metadata;
    const subscription = object.subscription?.id ?? object.id;
    const customer = object.customer?.id ?? object.customer_id;
    if ((ref?.reportsUserId || ref?.clerkId) && subscription && customer) {
      await ctx.runMutation(internal.subscriptions.activateProPlan, {
        ...ref, creemSubscriptionId: subscription, creemCustomerId: customer,
      });
    }
  } else if (object.id && (eventType === "subscription.canceled" || eventType === "subscription.expired")) {
    await ctx.runMutation(internal.subscriptions.cancelProPlan, { creemSubscriptionId: object.id });
  }
  return Response.json({ received: true });
});

export const activateProPlan = internalMutation({
  args: {
    reportsUserId: v.optional(v.string()),
    clerkId: v.optional(v.string()),
    creemCustomerId: v.string(),
    creemSubscriptionId: v.string(),
  },
  handler: async (ctx, args) => {
    const id = args.reportsUserId && ctx.db.normalizeId("users", args.reportsUserId);
    const user = id
      ? await ctx.db.get("users", id)
      : args.clerkId && await ctx.db.query("users")
          .withIndex("by_clerk_id", q => q.eq("clerkId", args.clerkId)).unique();
    if (!user || user.plan === "unlimited" || user.role === "admin") return;
    await ctx.db.patch("users", user._id, {
      plan: "pro",
      creemCustomerId: args.creemCustomerId,
      creemSubscriptionId: args.creemSubscriptionId,
      planUpdatedAt: Date.now(),
    });
  },
});

export const cancelProPlan = internalMutation({
  args: { creemSubscriptionId: v.string() },
  handler: async (ctx, args) => {
    const user = await ctx.db.query("users")
      .withIndex("by_creem_subscription", q => q.eq("creemSubscriptionId", args.creemSubscriptionId))
      .unique();
    if (!user || user.plan === "unlimited" || user.role === "admin") return;
    await ctx.db.patch("users", user._id, {
      plan: "free",
      creemSubscriptionId: undefined,
      planUpdatedAt: Date.now(),
    });
  },
});
