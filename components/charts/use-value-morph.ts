"use client";

import { useMotionOff } from "@/hooks/useInterfaceMotion";
import {
  animate,
  type MotionValue,
  useMotionValue,
  useTransform,
} from "motion/react";
import { useLayoutEffect, useRef, useState } from "react";
import { DATA_MORPH_DURATION_MS, DATA_MORPH_EASE } from "./motion-utils";

function lerpValues(
  from: readonly number[],
  to: readonly number[],
  progress: number
): number[] {
  return to.map((target, index) => {
    const start = from[index] ?? target;
    return start + (target - start) * progress;
  });
}

/**
 * Tweens a few numbers (slice angles, radii…) from what is on screen to new
 * targets when they change after the enter animation — the polar-chart
 * counterpart of the cartesian data morph (same duration and ease).
 *
 * `morphing` is true only while a tween runs: bind `values` (via
 * `useTransform`) to the element then, and render plain static attributes
 * otherwise, so no Motion subscription outlives the morph. Interrupting a
 * tween restarts from the values currently drawn.
 */
export function useValueMorph(
  targets: readonly number[],
  {
    enabled,
    durationMs = DATA_MORPH_DURATION_MS,
  }: { enabled: boolean; durationMs?: number }
): { values: MotionValue<number[]>; morphing: boolean } {
  const reducedMotion = useMotionOff();
  const key = targets.join(",");
  const fromRef = useRef<readonly number[]>(targets);
  const toRef = useRef<readonly number[]>(targets);
  const shownRef = useRef<readonly number[]>(targets);
  const prevKeyRef = useRef(key);
  const progress = useMotionValue(1);
  // Read by the effect without restarting it: only new targets start a morph.
  const active = enabled && !reducedMotion && durationMs > 0;
  // Set the binding for this transition before paint. Only completion changes
  // it asynchronously, so an interrupted tween cannot hide the next one.
  const [current, setCurrent] = useState({ key, active, morphing: false });
  if (current.key !== key || current.active !== active) {
    setCurrent({ key, active, morphing: active && current.key !== key });
  }
  const optionsRef = useRef({ targets, durationMs });
  useLayoutEffect(() => {
    optionsRef.current = { targets, durationMs };
  }, [durationMs, targets]);

  const values = useTransform(progress, (p) => {
    const next = lerpValues(fromRef.current, toRef.current, p);
    shownRef.current = next;
    return next;
  });

  // Layout effect: the first morph frame is committed before paint, so the
  // new target never flashes ahead of the tween.
  useLayoutEffect(() => {
    if (prevKeyRef.current === key && active) {
      return;
    }
    prevKeyRef.current = key;
    const { targets, durationMs: duration } = optionsRef.current;
    fromRef.current = active ? shownRef.current : targets;
    toRef.current = targets;
    if (!active) {
      shownRef.current = targets;
      progress.jump(1);
      return;
    }
    progress.jump(0);
    const control = animate(progress, 1, {
      duration: duration / 1000,
      ease: [...DATA_MORPH_EASE],
      onComplete: () => setCurrent((state) =>
        state.key === key ? { ...state, morphing: false } : state
      ),
    });
    return () => control.stop();
  }, [active, key, progress]);

  return { values, morphing: current.morphing };
}
