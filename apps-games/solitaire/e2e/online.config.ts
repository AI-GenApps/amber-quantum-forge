import { defineConfig } from "@playwright/test";

/// The online E2E: the app on a Vite dev server with `VITE_ONLINE_FAKE_AUTH=1`, talking to the real
/// Solitaire routes on an in-memory store (`dev-server.mjs`). Run from `apps-games/solitaire`:
///
///   bunx playwright test -c e2e/online.config.ts
///
/// The specs are named `*.online.ts` so the default config (`playwright.config.ts`, offline only,
/// no API server) never picks them up.
const WEB_PORT = 4038;
const API_PORT = 4102;

export default defineConfig({
  testDir: ".",
  testMatch: "**/*.online.ts",
  outputDir: "../../../node_modules/.cache/solitaire-e2e-online-results",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: { baseURL: `http://127.0.0.1:${WEB_PORT}`, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
  webServer: [
    {
      command: "bun e2e/dev-server.mjs",
      cwd: "..",
      url: `http://127.0.0.1:${API_PORT}/dev/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        API_JWT_SECRET: "e2e-only-secret-that-is-at-least-32-characters-long",
        SOLITAIRE_DEV_PORT: String(API_PORT),
      },
    },
    {
      command: `bunx vite --host 127.0.0.1 --port ${WEB_PORT} --strictPort`,
      cwd: "..",
      url: `http://127.0.0.1:${WEB_PORT}`,
      reuseExistingServer: false,
      timeout: 90_000,
      env: {
        VITE_API_BASE_URL: `http://127.0.0.1:${API_PORT}`,
        VITE_ONLINE_FAKE_AUTH: "1",
      },
    },
  ],
});
