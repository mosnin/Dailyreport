"use client";

import { MotionButton } from "@/components/ui/motion";

import { Pressable } from "@/components/ui/button";
import * as React from "react";
import { motion } from "motion/react";
import { useMotionOff } from "@/hooks/useInterfaceMotion";
import { appear, press } from "@/lib/motion";
import { Compass, Check, X } from "@/components/icons";

type StagingItem = {
  id: string;
  text: string;
  status: "pending" | "accepted" | "dismissed";
};

export function StagingArea({
  items,
  onAccept,
  onDismiss,
  onDone,
  busy,
}: {
  items: StagingItem[];
  onAccept: (id: string) => void | Promise<void>;
  onDismiss: (id: string) => void;
  onDone: () => void;
  busy: boolean;
}): React.JSX.Element {
  const still = useMotionOff();
  const pending = items.filter((i) => i.status === "pending");
  const decided = items.length - pending.length;
  const accepted = items.filter((i) => i.status === "accepted").length;
  const allDecided = pending.length === 0 && items.length > 0;

  return (
    <motion.div
      {...appear(still)}
      className="rounded-2xl border border-primary/20 bg-primary/5 p-4 space-y-3"
    >
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <Compass className="w-4 h-4 text-primary" />
          <span className="text-sm font-semibold">{allDecided ? "All reviewed" : "AI suggestions"}</span>
        </div>
        <span role="status" className="text-xs text-muted-foreground tabular-nums">
          {decided} of {items.length} reviewed
        </span>
      </div>

      {pending.map((item) => (
        <motion.div
          key={item.id}
          layout={still ? false : "position"}
          {...appear(still)}
          className="rounded-xl border border-border bg-card px-4 py-3 flex items-start gap-3"
        >
          <p className="flex-1 text-sm leading-relaxed">{item.text}</p>
          <div className="shrink-0 flex items-center gap-1.5 mt-0.5">
            <MotionButton
              whileTap={still ? undefined : press}
              onClick={() => onDismiss(item.id)}
              aria-label={"Skip " + item.text.slice(0, 60)}
              disabled={busy}
              className="w-11 h-11 rounded-full flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </MotionButton>
            <MotionButton
              whileTap={still ? undefined : press}
              onClick={() => onAccept(item.id)}
              aria-label={"Keep " + item.text.slice(0, 60)}
              disabled={busy}
              className="w-11 h-11 rounded-full flex items-center justify-center text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
            >
              <Check className="w-3.5 h-3.5" />
            </MotionButton>
          </div>
        </motion.div>
      ))}

      {allDecided && (
        <div className="text-center py-3 space-y-3">
          <p className="text-sm text-muted-foreground">
            {accepted > 0
              ? `${accepted} affirmation${accepted === 1 ? "" : "s"} added to your list.`
              : "You skipped all the suggestions. Your list is unchanged."}
          </p>
          <Pressable
            onClick={onDone}
            className="text-sm min-h-11 min-w-11 text-primary font-medium transition-colors"
          >
            Done
          </Pressable>
        </div>
      )}
    </motion.div>
  );
}
