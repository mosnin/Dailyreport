"use client";

import { motion } from "motion/react";
import { useLinkStatus } from "next/link";
import { useMotionOff } from "@/hooks/useInterfaceMotion";
import { settle } from "@/lib/motion";
import { Pressable } from "./button";

export const MotionButton = motion.create(Pressable);

// Give each control its own useId() so simultaneous switches and portal
// controls never share a layout animation across different screens.
export function Selection({ group }: { group: string }) {
  const still = useMotionOff();
  if (still) return <i className="rq-selection" aria-hidden />;
  return (
    <motion.i
      aria-hidden
      initial={false}
      className="rq-selection"
      layoutId={group}
      transition={settle}
      style={{ borderRadius: "var(--selection-radius, 6px)" }}
    />
  );
}

// Next owns pending, including aborted, superseded and cached navigations.
export function LinkStatus() {
  const { pending } = useLinkStatus();
  return pending ? <i className="rq-link-pending" role="status" aria-label="Opening" /> : null;
}
