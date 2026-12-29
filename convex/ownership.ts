import { api } from "./_generated/api";
import type { QueryCtx, ActionCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";

export async function currentProfile(ctx: QueryCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return null;
  return ctx.db
    .query("users")
    .withIndex("by_auth_id", (q) => q.eq("authId", identity.subject))
    .unique();
}

export async function requireOwner(ctx: QueryCtx, userId: Id<"users">) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new Error("Not authenticated");
  const user = await ctx.db.get("users", userId);
  if (!user || user.authId !== identity.subject) throw new Error("Unauthorized");
  return user;
}

// Actions run outside a database transaction. Resolve the principal through a
// query before scheduling work or reading the user's data in an internal call.
export async function requireActionOwner(ctx: ActionCtx, userId: Id<"users">): Promise<void> {
  const owner = await ctx.runQuery(api.users.current, {});
  if (!owner || owner._id !== userId) throw new Error("Unauthorized");
}

export async function requireLinkedGoal(ctx: QueryCtx, userId: Id<"users">, goal?: Id<"goals"> | null) {
  if (!goal) return;
  if ((await ctx.db.get("goals", goal))?.userId !== userId) throw Error("Choose a goal from this account.");
}
