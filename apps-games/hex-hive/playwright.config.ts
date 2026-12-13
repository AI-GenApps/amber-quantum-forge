import { defineConfig } from "@playwright/test";

/// The e2e suite plays the real app in Chromium against the real arcade routes on an in-memory
/// store, with a stand-in for Firebase sign-in (see `e2e/README.md`). No database, Redis, Firebase
/// project or Vercel env is touched.
const WEB_PORT = 4032;
const API_PORT = 4132;
const API = `http://127.0.0.1:${API_PORT}`;

export default defineConfig({
  testDir: "e2e",
  // Traces and failure artefacts stay out of git.
  outputDir: "../../node_modules/.cache/hex-hive-e2e-results",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 150_000,
  expect: { timeout: 15_000 },
  reporter: [
    ["list"],
    ["json", { outputFile: "../../node_modules/.cache/hex-hive-e2e-report.json" }],
  ],
  use: { baseURL: `http://127.0.0.1:${WEB_PORT}`, trace: "retain-on-failure" },
  projects: [
    {
      name: "phone",
      use: {
        browserName: "chromium",
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
      },
    },
    {
      name: "desktop",
      use: { browserName: "chromium", viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: [
    {
      command: "bun ../../packages/api/scripts/arcade-dev-server.ts",
      url: `${API}/dev/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      // Kept in the reporter output: a crashed stand-in server must not fail silently.
      stdout: "pipe",
      stderr: "pipe",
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
