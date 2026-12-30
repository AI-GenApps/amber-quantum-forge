import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "happy-dom",
    include: ["test/**/*.test.{ts,tsx}", "../two-player-shared/src/**/*.test.{ts,tsx}"],
    testTimeout: 60000,
    fsModuleCache: false,
  },
});
