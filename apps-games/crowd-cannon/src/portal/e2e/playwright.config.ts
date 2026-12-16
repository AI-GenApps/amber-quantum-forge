import { join } from "node:path";
import { defineConfig } from "@playwright/test";

/**
 * The portal checks: build each portal's ZIP, unpack it, serve it on a CDN-like origin and load it in
 * an iframe on another origin. Run from `apps-games/crowd-cannon`:
 *   bunx playwright test -c src/portal/e2e/playwright.config.ts
 */
export default defineConfig({
  testDir: import.meta.dirname,
  testMatch: "*.spec.ts",
  globalSetup: join(import.meta.dirname, "setup.ts"),
  outputDir: join(import.meta.dirname, "../../../../../node_modules/.cache/portals-e2e-results"),
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 180_000,
  expect: { timeout: 20_000 },
  reporter: [["list"]],
  use: {
    browserName: "chromium",
    viewport: { width: 1280, height: 720 },
    trace: "retain-on-failure",
  },
});
