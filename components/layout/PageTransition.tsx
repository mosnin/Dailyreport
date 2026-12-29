"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { animate } from "motion/mini";
import { useMotionOff } from "@/hooks/useInterfaceMotion";
import { motionOff } from "@/lib/motion-preference";
import { feedback } from "@/lib/motion";

/** Change the committed view in place. No outgoing forms, route snapshots, or
 * transforms on an ancestor of sticky toolbars, fixed overlays or the graph. */
export function PageTransition({ current, children }: { current: string; children: ReactNode }) {
  const content = useRef<HTMLDivElement>(null);
  const previous = useRef(current);
  const still = useMotionOff();

  useLayoutEffect(() => {
    const changed = current !== previous.current;
    previous.current = current;
    const node = content.current;
    if (!node || !changed || still || motionOff()) return;
    const animation = animate(node, { opacity: [0.8, 1] }, feedback);
    return () => animation.cancel();
  }, [current, still]);

  return <div id="workspace-content" tabIndex={-1} className="rq-content" ref={content}>{children}</div>;
}
