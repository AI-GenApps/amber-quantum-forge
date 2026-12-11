import { defineConfig } from "vitest/config";

/// Integration suite for the realtime transport (real Redis + Postgres, two
/// server processes). Run with `bun run test:realtime` (sets REDIS_INTEGRATION=1);
/// without that variable the suite skips itself and logs why.
export default defineConfig({
  test: {
    environment: "node",
    include: ["test/chess-realtime/**/*.test.ts"],
    setupFiles: ["./test/setup.ts"],
    testTimeout: 90_000,
    hookTimeout: 120_000,
    fileParallelism: false,
  },
});
