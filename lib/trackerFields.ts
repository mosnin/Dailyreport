import { v } from "convex/values";

export const FIELD = v.object({
  key: v.string(),
  label: v.string(),
  type: v.union(
    v.literal("number"),
    v.literal("scale"),
    v.literal("boolean"),
    v.literal("duration"),
    v.literal("text"),
  ),
  unit: v.optional(v.string()),
  min: v.optional(v.number()),
  max: v.optional(v.number()),
  target: v.optional(v.number()),
  direction: v.optional(
    v.union(v.literal("higher"), v.literal("lower"), v.literal("target"), v.literal("boolean")),
  ),
  weight: v.number(),
});
