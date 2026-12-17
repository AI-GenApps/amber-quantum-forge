import { defineConfig } from "vitest/config";

/// The default `bun run test`: the whole @repo/api suite plus the realtime unit
/// and route tests in ONE vitest run, so file filters after `--` (CI passes them)
/// apply to everything. The Redis integration file is included but skips itself
/// (and logs why) unless REDIS_INTEGRATION=1; `bun run test:realtime` runs it.
export default defineConfig({
  test: {
    environment: "node",
    // The Postgres-backed suites share one throwaway database, so files run one at a time
    // whenever any of them is enabled (keep in step with ../../vitest.config.ts).
    fileParallelism: !(
      process.env.MERGE_RELAY_TEST_DATABASE_URL ||
      process.env.LUDO_TEST_DATABASE_URL ||
      process.env.MATCH_TEST_DATABASE_URL
    ),
    include: ["src/**/*.test.ts", "test/chess-realtime/**/*.test.ts"],
    setupFiles: ["./test/setup.ts"],
  },
});
