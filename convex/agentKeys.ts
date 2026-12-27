import { v } from "convex/values";
import { internalMutation, mutation, query, type QueryCtx } from "./_generated/server";
import { agentAccess } from "./schema";
import { currentProfile } from "./ownership";
import { newConnection, parseCall } from "../lib/agent-tools";
import { runReportTool } from "./agentOperations";

const ttl = 90 * 86400000;
export const list = query({
  args: {},
  handler: async ctx => {
    const user = await currentProfile(ctx);
    if (!user) return [];
    const rows = await ctx.db.query("agentKeys").withIndex("by_user_expiry", q => q.eq("userId", user._id))
      .order("desc").take(50);
    return rows.map(({ _id, label, access, expiresAt, lastUsedAt }) =>
      ({ _id, label, access, expiresAt, lastUsedAt }));
  },
});

export const issue = mutation({
  args: {
    label: v.string(), access: agentAccess, digest: v.string(),
    curriculum: v.optional(v.object({ id: v.string(), wrapped: v.string() })),
  },
  handler: async (ctx, { label, access, digest, curriculum }) => {
    const user = await currentProfile(ctx);
    if (!user) throw new Error("Not authenticated");
    const input = newConnection.parse({ label, access });
    if (!/^[a-f0-9]{64}$/.test(digest) || (access.curriculum !== "off") !== !!curriculum ||
        (curriculum && (curriculum.wrapped.length > 1024 || curriculum.id.length > 64)))
      throw new Error("Invalid connection");
    if (await lookup(ctx, digest)) throw new Error("Duplicate key");
    const active = await ctx.db.query("agentKeys")
      .withIndex("by_user_expiry", q => q.eq("userId", user._id).gt("expiresAt", Date.now())).take(50);
    if (active.length >= 50) throw new Error("Revoke an old connection before adding another");
    return ctx.db.insert("agentKeys", { userId: user._id, ...input, digest, curriculum, expiresAt: Date.now() + ttl });
  },
});

export const revoke = mutation({
  args: { id: v.id("agentKeys") },
  handler: async (ctx, { id }) => {
    const user = await currentProfile(ctx);
    const row = await ctx.db.get("agentKeys", id);
    if (!row || !user || row.userId !== user._id) throw new Error("Connection unavailable");
    await ctx.db.delete("agentKeys", id);
    return { curriculumId: row.curriculum?.id };
  },
});

function lookup(ctx: QueryCtx, digest: string) {
  return ctx.db.query("agentKeys").withIndex("by_digest", q => q.eq("digest", digest)).unique();
}

// The HTTP action hashes the bearer before calling this function. Recheck
// expiry, scope and ownership in the same transaction as every local write.
export const invoke = internalMutation({
  args: { digest: v.string(), body: v.optional(v.string()) },
  handler: async (ctx, { digest, body }) => {
    const row = await lookup(ctx, digest);
    if (!row || row.expiresAt <= Date.now()) return { status: 401, data: null };
    const user = await ctx.db.get("users", row.userId);
    if (!user?.authId) return { status: 401, data: null };
    if (!row.lastUsedAt || Date.now() - row.lastUsedAt > 60000)
      await ctx.db.patch("agentKeys", row._id, { lastUsedAt: Date.now() });
    if (body === undefined) return { status: 200, data: { access: row.access, wrapped: row.curriculum?.wrapped } };
    let json: unknown;
    try {
      json = JSON.parse(body);
    } catch {
      return { status: 400, data: null };
    }
    const call = parseCall(json, row.access);
    if (!call) return { status: 403, data: { error: "Check your permissions, tool inputs and date range." } };
    return { status: 200, data: await runReportTool(ctx, user, call) };
  },
});
