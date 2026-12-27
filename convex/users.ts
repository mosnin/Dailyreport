import { mutation, query, internalQuery, internalMutation, env } from "./_generated/server";
import { v } from "convex/values";
import { authComponent } from "./auth";
import { currentProfile, requireOwner } from "./ownership";

export const current = query({
  args: {},
  handler: currentProfile,
});

// Bind the stable Reports row only to a verified provider subject. Old profile
// emails were browser-supplied, so they are never proof of an account link.
export const ensure = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await authComponent.getAuthUser(ctx);
    if (!identity?.email || identity.emailVerified !== true) throw new Error("Verified email required");
    const existing = await currentProfile(ctx);
    if (existing) return existing;

    const email = identity.email.trim().toLowerCase();
    const authId = identity._id;
    // Pause first-time links and registrations while the verified export is being
    // staged. Existing Better Auth profiles continue to work during a retry.
    if (env.ACCOUNT_IMPORT_PENDING === "1") return null;
    const link = await ctx.db.query("accountLinks").withIndex("by_email", q => q.eq("email", email)).unique();
    if (link) {
      const user = await ctx.db.query("users")
        .withIndex("by_clerk_id", q => q.eq("clerkId", link.clerkId)).unique();
      if (user) {
        if (user.authId) throw new Error("Account already linked");
        await ctx.db.patch("users", user._id, { authId, email });
        await ctx.db.delete("accountLinks", link._id);
        return { ...user, authId, email };
      }
      // Some returning users only opened Learn. Retain their learning subject too.
      await ctx.db.delete("accountLinks", link._id);
    } else {
      // Never silently replace an unclaimed legacy profile with an empty one.
      const prior = await ctx.db.query("users").withIndex("by_email", q => q.eq("email", email)).first();
      if (prior) return null;
    }

    const id = await ctx.db.insert("users", {
      authId, email,
      ...(link ? { clerkId: link.clerkId } : {}),
      name: identity.name?.trim() || email.split("@")[0],
      onboardingComplete: false,
      createdAt: Date.now(),
    });
    return ctx.db.get("users", id);
  },
});

// Operator-only import of verified primary addresses from the old provider.
// Re-running the same import is safe. Conflicting bindings fail the whole batch.
export const stageLegacyAccounts = internalMutation({
  args: { accounts: v.optional(v.array(v.object({ clerkId: v.string(), email: v.string() }))) },
  handler: async (ctx, args) => {
    const batch = args.accounts ? [] : await ctx.db.query("accountImport").take(100);
    const accounts = args.accounts ?? batch;
    if (accounts.length > 100) throw new Error("Import at most 100 accounts at a time");
    let staged = 0;
    for (const account of accounts) {
      const clerkId = account.clerkId.trim();
      const email = account.email.trim().toLowerCase();
      if (!/^user_[a-zA-Z0-9]+$/.test(clerkId) || !/^[^@\s]+@[^@\s]+$/.test(email))
        throw new Error("Invalid account");
      const byEmail = await ctx.db.query("accountLinks").withIndex("by_email", q => q.eq("email", email)).unique();
      const byId = await ctx.db.query("accountLinks").withIndex("by_legacy", q => q.eq("clerkId", clerkId)).unique();
      if (byEmail || byId) {
        if (byEmail?._id !== byId?._id) throw new Error("Conflicting legacy accounts");
        continue;
      }
      const user = await ctx.db.query("users").withIndex("by_clerk_id", q => q.eq("clerkId", clerkId)).unique();
      const matches = await ctx.db.query("users").withIndex("by_email", q => q.eq("email", email)).take(2);
      if (matches.some(m => m._id !== user?._id)) throw new Error("Resolve duplicate profiles before linking");
      if (user?.authId) {
        if (user.email !== email) throw new Error("Account already linked to another address");
        continue;
      }
      await ctx.db.insert("accountLinks", { email, clerkId });
      staged++;
    }
    for (const row of batch) await ctx.db.delete("accountImport", row._id);
    return args.accounts ? { staged } : { staged, processed: batch.length };
  },
});

// Report counts only. No profile or credential data leaves the deployment.
export const migrationStatus = internalQuery({
  args: { cursor: v.union(v.string(), v.null()) },
  handler: async (ctx, { cursor }) => {
    const page = await ctx.db.query("users")
      .withIndex("by_clerk_id", q => q.gt("clerkId", undefined))
      .paginate({ cursor, numItems: 100 });
    let linked = 0, pending = 0, missing = 0;
    for (const profile of page.page) {
      if (profile.authId) linked++;
      else if (profile.clerkId && await ctx.db.query("accountLinks")
        .withIndex("by_legacy", q => q.eq("clerkId", profile.clerkId!)).unique()) pending++;
      else missing++;
    }
    return { linked, pending, missing, cursor: page.isDone ? null : page.continueCursor };
  },
});

export const completeOnboarding = mutation({
  args: {
    userId: v.id("users"),
    bio: v.string(),
    timezone: v.string(),
    dreams: v.object({
      financial: v.optional(v.string()),
      health: v.optional(v.string()),
      relationships: v.optional(v.string()),
      other: v.optional(v.string()),
    }),
    yearlyGoal: v.string(),
  },
  handler: async (ctx, args) => {
    await requireOwner(ctx, args.userId);

    await ctx.db.patch(args.userId, {
      bio: args.bio,
      timezone: args.timezone,
      onboardingComplete: true,
    });

    const now = Date.now();
    const dreamCategories = ["financial", "health", "relationships", "other"] as const;
    for (const cat of dreamCategories) {
      const title = args.dreams[cat]?.trim();
      if (title) {
        await ctx.db.insert("dreams", {
          userId: args.userId,
          category: cat,
          title,
          createdAt: now,
        });
      }
    }

    if (args.yearlyGoal.trim()) {
      const year = new Date().getFullYear().toString();
      await ctx.db.insert("goals", {
        userId: args.userId,
        category: "yearly",
        periodKey: year,
        title: args.yearlyGoal.trim(),
        completed: false,
        createdAt: now,
      });
    }
  },
});

export const migrateLifelongGoals = mutation({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const user = await requireOwner(ctx, args.userId);

    if (user.lifelongMigrated) return { migrated: 0 };

    const lifelong = await ctx.db
      .query("goals")
      .withIndex("by_user_category_period", (q) =>
        q.eq("userId", args.userId).eq("category", "lifelong").eq("periodKey", "all")
      )
      .collect();

    const now = Date.now();
    for (const g of lifelong) {
      await ctx.db.insert("dreams", {
        userId: args.userId,
        category: "other",
        title: g.title,
        createdAt: now,
      });
      await ctx.db.delete(g._id);
    }

    await ctx.db.patch(args.userId, { lifelongMigrated: true });
    return { migrated: lifelong.length };
  },
});

export const updateStyles = mutation({
  args: {
    userId: v.id("users"),
    affirmationStyle: v.optional(v.string()),
    affirmationCustomInstructions: v.optional(v.string()),
    visualizationStyle: v.optional(v.string()),
    visualizationCustomInstructions: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireOwner(ctx, args.userId);
    await ctx.db.patch(args.userId, {
      affirmationStyle: args.affirmationStyle,
      affirmationCustomInstructions: args.affirmationCustomInstructions,
      visualizationStyle: args.visualizationStyle,
      visualizationCustomInstructions: args.visualizationCustomInstructions,
    });
  },
});

// ── Admin functions ────────────────────────────────────────────────────────

export const listAll = query({
  args: {},
  handler: async (ctx) => {
    const caller = await currentProfile(ctx);
    if (!caller || caller.role !== "admin") return null;
    return ctx.db.query("users").order("desc").collect();
  },
});

export const adminUpdatePlan = mutation({
  args: {
    targetUserId: v.id("users"),
    plan: v.union(v.literal("free"), v.literal("pro"), v.literal("unlimited")),
  },
  handler: async (ctx, args) => {
    const caller = await currentProfile(ctx);
    if (!caller || caller.role !== "admin") throw new Error("Unauthorized");
    await ctx.db.patch(args.targetUserId, { plan: args.plan, planUpdatedAt: Date.now() });
  },
});

export const adminUpdateRole = mutation({
  args: {
    targetUserId: v.id("users"),
    role: v.union(v.literal("user"), v.literal("admin")),
  },
  handler: async (ctx, args) => {
    const caller = await currentProfile(ctx);
    if (!caller || caller.role !== "admin") throw new Error("Unauthorized");
    await ctx.db.patch(args.targetUserId, { role: args.role });
  },
});

export const updateProfile = mutation({
  args: { userId: v.id("users"), name: v.string(), bio: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await requireOwner(ctx, args.userId);
    await ctx.db.patch(args.userId, {
      name: args.name.trim(),
      bio: args.bio?.trim() ?? undefined,
    });
  },
});

export const updateEmailOptOut = mutation({
  args: { userId: v.id("users"), optOut: v.boolean() },
  handler: async (ctx, args) => {
    await requireOwner(ctx, args.userId);
    await ctx.db.patch(args.userId, { emailOptOut: args.optOut });
  },
});

export const updateTimezone = mutation({
  args: { userId: v.id("users"), timezone: v.string(), ifMissing: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    const user = await requireOwner(ctx, args.userId);
    if (args.ifMissing && user.timezone) return;
    if (!args.timezone || args.timezone.length > 100) throw new Error("Invalid time zone");
    new Intl.DateTimeFormat("en-US", { timeZone: args.timezone });
    await ctx.db.patch(args.userId, { timezone: args.timezone });
  },
});

// Called by server-side actions (no auth context) - returns minimal user fields needed by the agent
export const getUserForScheduler = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const user = await ctx.db.get(args.userId);
    if (!user) return null;
    return { name: user.name, timezone: user.timezone ?? "UTC", externalId: user.clerkId ?? user.authId };
  },
});

export const getStats = query({
  args: { userId: v.id("users"), clientDate: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const user = await ctx.db.get(args.userId);
    if (!user || user.authId !== identity.subject) return null;

    const now = Date.now();
    const createdAt = user.createdAt;
    const dayMs = 86400000;

    const daysSinceSignup = Math.floor((now - createdAt) / dayMs);
    const weeksSinceSignup = Math.floor(daysSinceSignup / 7);

    const dailyReports = await ctx.db
      .query("dailyReports")
      .withIndex("by_user_date", (q) => q.eq("userId", args.userId))
      .collect();

    const weeklyReports = await ctx.db
      .query("weeklyReports")
      .withIndex("by_user_week", (q) => q.eq("userId", args.userId))
      .collect();

    const dailyAccuracy =
      daysSinceSignup > 0
        ? Math.round((dailyReports.length / daysSinceSignup) * 100)
        : 100;

    const weeklyAccuracy =
      weeksSinceSignup > 0
        ? Math.round((weeklyReports.length / weeksSinceSignup) * 100)
        : 100;

    const submittedDates = new Set(dailyReports.map((r) => r.date));
    let streak = 0;
    // Use client-provided date to avoid UTC vs local timezone mismatch on streak calculation
    const todayStr = args.clientDate ?? new Date().toISOString().split("T")[0];
    for (let i = 0; i <= 365; i++) {
      const [y, mo, d] = todayStr.split("-").map(Number);
      const date = new Date(y, mo - 1, d - i);
      const dateStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
      if (submittedDates.has(dateStr)) {
        streak++;
      } else if (i > 0) {
        break;
      }
    }

    return {
      dailyAccuracy: Math.min(dailyAccuracy, 100),
      weeklyAccuracy: Math.min(weeklyAccuracy, 100),
      streak,
      totalDailyReports: dailyReports.length,
      totalWeeklyReports: weeklyReports.length,
    };
  },
});
