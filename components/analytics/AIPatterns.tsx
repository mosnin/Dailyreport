"use client";

import { Pressable } from "@/components/ui/button";
import { useState } from "react";
import { useAction } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { BentoCard } from "@/components/bento/BentoCard";
import { toast } from "@/components/ui/notifications";
import { motion } from "motion/react";

type Pattern = { title: string; detail: string; area: string };

export function AIPatterns({ userId }: { userId: Id<"users"> }) {
  const analyze = useAction(api.lifePatterns.analyze);
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState<string | null>(null);
  const [patterns, setPatterns] = useState<Pattern[] | null>(null);

  async function run() {
    setLoading(true);
    try {
      const res = await analyze({ userId });
      setSummary(res.summary);
      setPatterns(res.patterns);
    } catch {
      toast.error("Could not analyze patterns right now.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <BentoCard delay={0.12}>
      <div className="flex items-center justify-between gap-3 mb-3">
        <h2 className="font-semibold">AI patterns</h2>
        <Pressable
          onClick={run}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-full bg-primary text-primary-foreground px-4 py-1.5 text-sm font-semibold disabled:opacity-60"
        >
          {loading ? "Analyzing..." : patterns ? "Re-run" : "Find patterns"}
        </Pressable>
      </div>

      {!patterns && !loading && (
        <p className="text-sm text-muted-foreground">
          Let AI scan every area together - sleep, mood, money, execution, projects - and surface the cross-domain
          patterns moving your Life Score.
        </p>
      )}

      {summary && <p className="text-sm text-foreground/90 leading-relaxed mb-3">{summary}</p>}

      {patterns && patterns.length > 0 && (
        <div className="space-y-2">
          {patterns.map((p, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className="rounded-2xl border border-border bg-background/40 p-3.5"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold">{p.title}</p>
                <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{p.detail}</p>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </BentoCard>
  );
}
