import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    // The Postgres-backed suites share one throwaway database (the Ludo ones read and write whole
    // environments of it), so test files run one at a time whenever any of them is enabled.
    fileParallelism: !(
      process.env.MERGE_RELAY_TEST_DATABASE_URL ||
      process.env.LUDO_TEST_DATABASE_URL ||
      process.env.MATCH_TEST_DATABASE_URL
    ),
    include: ["src/**/*.test.ts"],
    setupFiles: ["./test/setup.ts"],
  },
});
