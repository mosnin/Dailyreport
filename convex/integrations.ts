import { calendarEvents, startLink, verifyConnection, projectList, Disconnected } from "../lib/composio";
import { api, internal } from "./_generated/api";
import { requireOwner } from "./ownership";
import { action, internalMutation, internalQuery, mutation, query } from "./_generated/server";
import { v } from "convex/values";

const TOOL = v.union(v.literal("clickup"), v.literal("trello"), v.literal("googlecalendar"));
const PLATFORM = v.union(TOOL, v.literal("gmail"), v.literal("slack"), v.literal("notion"), v.literal("asana"));
const FROM = v.union(v.literal("settings"), v.literal("projects"));
const scope = { userId: v.id("users"), platform: TOOL };

// A new connection remains pending until the provider confirms its owner.
// Starting an attempt must not disconnect a working account.
export const rememberAttempt = internalMutation({
  args: { ...scope, nonce: v.string(), connectionId: v.string(), from: FROM },
  handler: async (ctx, { userId, platform, nonce, connectionId, from }) => {
    await requireOwner(ctx, userId);
    const stored = await ctx.db
      .query("integrations")
      .withIndex("by_user_platform", (q) => q.eq("userId", userId).eq("platform", platform))
      .first();
    const pending = { nonce, connectionId, from, expiresAt: Date.now() + 15 * 60 * 1000 };
    if (stored) await ctx.db.patch(stored._id, { pending });
    else
      await ctx.db.insert("integrations", {
        userId,
        platform,
        connected: false,
        composioConnectionId: "",
        connectedAt: 0,
        pending,
      });
  },
});

export const begin = action({
  args: { ...scope, from: FROM },
  handler: async (ctx, { userId, platform, from }): Promise<{ redirectUrl: string }> => {
    const actor = await ctx.runQuery(api.users.current, {});
    if (!actor?.authId || actor._id !== userId) throw Error("Unauthorized");
    const nonce = crypto.randomUUID();
    const url = new URL("/api/integrations/callback", process.env.SITE_URL);
    url.searchParams.set("tool", platform);
    url.searchParams.set("attempt", nonce);
    const link = await startLink(
      process.env.COMPOSIO_API_KEY ?? "",
      actor.clerkId ?? actor.authId,
      platform,
      url.href,
    );
    await ctx.runMutation(internal.integrations.rememberAttempt, {
      userId,
      platform,
      nonce,
      connectionId: link.connectionId,
      from,
    });
    return { redirectUrl: link.redirectUrl };
  },
});
const attemptArgs = { ...scope, nonce: v.string(), connectionId: v.string() };
const belongs = (
  pending: { nonce: string; connectionId: string; expiresAt: number } | undefined,
  nonce: string,
  id: string,
) => {
  return (
    pending !== undefined &&
    pending.connectionId === id &&
    pending.nonce === nonce &&
    pending.expiresAt > Date.now()
  );
};

export const pendingAttempt = internalQuery({
  args: attemptArgs,
  handler: async (ctx, { userId, platform, nonce, connectionId }) => {
    const user = await requireOwner(ctx, userId);
    const item = await ctx.db
      .query("integrations")
      .withIndex("by_user_platform", (q) => q.eq("userId", userId).eq("platform", platform))
      .first();
    if (!item || !belongs(item.pending, nonce, connectionId)) throw Error("Connection expired.");
    return user.clerkId ?? user.authId;
  },
});

export const confirmAttempt = internalMutation({
  args: attemptArgs,
  handler: async (ctx, { userId, platform, nonce, connectionId }) => {
    await requireOwner(ctx, userId);
    const item = await ctx.db
      .query("integrations")
      .withIndex("by_user_platform", (q) => q.eq("userId", userId).eq("platform", platform))
      .first();
    if (!item?.pending || !belongs(item.pending, nonce, connectionId)) throw Error("Connection expired.");
    await ctx.db.patch(item._id, {
      pending: undefined,
      connected: true,
      composioConnectionId: connectionId,
      connectedAt: Date.now(),
    });
    return item.pending.from;
  },
});

export const complete = action({
  args: attemptArgs,
  handler: async (ctx, args): Promise<"settings" | "projects"> => {
    const owner = await ctx.runQuery(internal.integrations.pendingAttempt, args);
    if (!owner) throw Error("Unauthorized");
    await verifyConnection(process.env.COMPOSIO_API_KEY ?? "", owner, args.platform, args.connectionId);
    return ctx.runMutation(internal.integrations.confirmAttempt, args);
  },
});

export const removeIntegration = mutation({
  args: { userId: v.id("users"), platform: PLATFORM },
  handler: async (ctx, { userId, platform }) => {
    await requireOwner(ctx, userId);
    const entries = await ctx.db
      .query("integrations")
      .withIndex("by_user_platform", (q) => q.eq("userId", userId).eq("platform", platform))
      .collect();
    for (const row of entries) await ctx.db.delete(row._id);
  },
});

export const getUserIntegrations = query({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    await requireOwner(ctx, userId);
    const entries = await ctx.db
      .query("integrations")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    return entries
      .filter((r) => r.connected)
      .map(({ platform, connected, connectedAt }) => ({ platform, connected, connectedAt }));
  },
});

export const getIntegrationByPlatform = internalQuery({
  args: { userId: v.id("users"), platform: PLATFORM },
  handler: async (ctx, { userId, platform }) => {
    const links = await ctx.db
      .query("integrations")
      .withIndex("by_user_platform", (q) => q.eq("userId", userId).eq("platform", platform))
      .collect();
    return links.filter((item) => item.connected).sort((a, b) => b.connectedAt - a.connectedAt)[0] ?? null;
  },
});

export const getConnectedPlatformsInternal = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    const entries = await ctx.db
      .query("integrations")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    return entries.filter((row) => row.connected).map((row) => row.platform);
  },
});

export const projects = action({
  args: { userId: v.id("users"), platform: v.union(v.literal("clickup"), v.literal("trello")) },
  handler: async (
    ctx,
    { userId, platform },
  ): Promise<
    { status: "disconnected" | "unavailable" } | { status: "ok"; created: number; updated: number }
  > => {
    const actor = await ctx.runQuery(api.users.current, {});
    if (!actor?.authId || actor._id !== userId) throw Error("Unauthorized");
    const row = await ctx.runQuery(internal.integrations.getIntegrationByPlatform, { userId, platform });
    if (!row) return { status: "disconnected" };
    try {
      const items = await projectList(
        process.env.COMPOSIO_API_KEY ?? "",
        actor.clerkId ?? actor.authId,
        platform,
        row.composioConnectionId,
      );
      if (!items.length) return { status: "ok", created: 0, updated: 0 };
      const counts = await ctx.runMutation(internal.projects.syncFromConnector, {
        userId,
        source: platform,
        connectionId: row.composioConnectionId,
        projects: items,
      });
      return { status: "ok", ...counts };
    } catch (e) {
      return { status: e instanceof Disconnected ? "disconnected" : "unavailable" };
    }
  },
});

// A calendar request is a transient read. Event titles never enter a journal,
// the search index, or an AI prompt when a user expands this section.
export const events = action({
  args: { userId: v.id("users"), date: v.string() },
  handler: async (
    ctx,
    { userId, date },
  ): Promise<
    | { status: "disconnected" | "unavailable" }
    | { status: "ok"; items: { title: string; time: string }[]; zone: string }
  > => {
    const actor = await ctx.runQuery(api.users.current, {});
    if (!actor?.authId || actor._id !== userId) throw Error("Unauthorized");
    const row = await ctx.runQuery(internal.integrations.getIntegrationByPlatform, {
      userId,
      platform: "googlecalendar",
    });
    if (!row) return { status: "disconnected" };
    try {
      const zone = actor.timezone ?? "UTC";
      const items = await calendarEvents(
        process.env.COMPOSIO_API_KEY ?? "",
        actor.clerkId ?? actor.authId,
        row.composioConnectionId,
        date,
        zone,
      );
      return { status: "ok", items, zone };
    } catch (e) {
      return { status: e instanceof Disconnected ? "disconnected" : "unavailable" };
    }
  },
});
