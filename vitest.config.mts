import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // The first isolated backend test in each worker loads and transforms
    // the Convex module graph. Allow for a cold cache on shared CI runners.
    testTimeout: 30_000,
  },
});
