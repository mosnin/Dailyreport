"use client";

import { useState } from "react";

/**
 * Keys drawn in the previous commit (`null` before the first one). Shapes
 * whose key is missing from it appeared through a data change, so they can
 * grow in from their origin while the rest morph from where they were.
 */
export function useDrawnKeys(keys: readonly string[]): Set<string> | null {
  const [drawn, remember] = useState<{
    keys: readonly string[];
    previous: Set<string> | null;
  }>(() => ({ keys, previous: null }));
  if (keys !== drawn.keys &&
      (keys.length !== drawn.keys.length || keys.some((k, i) => k !== drawn.keys[i]))) {
    remember({ keys, previous: new Set(drawn.keys) });
  }
  return drawn.previous;
}
