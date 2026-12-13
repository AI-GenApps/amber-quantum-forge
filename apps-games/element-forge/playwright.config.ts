import { defineConfig } from "@playwright/test";

/// The game runs against the real arcade API routes on an in-memory store, with a stand-in for
/// Firebase sign-in (`VITE_ONLINE_FAKE_AUTH`, accepted only by `arcade-dev-server.ts`). No
/// database, Redis, Firebase project or Vercel env is touched. Every spec runs twice, on a phone
/// (390x844) and a desktop (1280x800) viewport; screenshots land in the G5 evidence folder.
const API_PORT = 4135;
const WEB_PORT = 4035;
const API = `http://127.0.0.1:${API_PORT}`;

export default defineConfig({
  testDir: "e2e",
  // Traces and failure artefacts stay out of git.
  outputDir: "../../node_modules/.cache/element-forge-e2e-results",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 240_000,
  expect: { timeout: 15_000 },
  reporter: [["list"], ["./e2e/summary-reporter.ts"]],
  use: { baseURL: `http://127.0.0.1:${WEB_PORT}`, trace: "retain-on-failure" },
  projects: [
    {
      name: "phone-390x844",
      use: {
        browserName: "chromium",
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
      },
    },
    {
      name: "desktop-1280x800",
      use: { browserName: "chromium", viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: [
    {
      command: "bun ../../packages/api/scripts/arcade-dev-server.ts",
      url: `${API}/dev/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        API_JWT_SECRET: "e2e-only-secret-not-used-anywhere-else",
        ARCADE_API_PORT: String(API_PORT),
      },
    },
    {
      command: `bunx vite --host 127.0.0.1 --port ${WEB_PORT} --strictPort`,
      url: `http://127.0.0.1:${WEB_PORT}`,
      reuseExistingServer: false,
      timeout: 90_000,
      env: { VITE_API_BASE_URL: API, VITE_ONLINE_FAKE_AUTH: "1" },
    },
  ],
});
