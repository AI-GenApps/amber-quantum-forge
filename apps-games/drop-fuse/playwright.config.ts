import { defineConfig } from "@playwright/test";

/// The real arcade routes run on an in-memory store with a stand-in for Firebase sign-in
/// (`packages/api/scripts/arcade-dev-server.ts`), and the game is served by Vite with the fake
/// guest turned on. No database, Firebase project or Vercel env is touched. The same specs run on
/// a phone-sized and a desktop-sized viewport (see `e2e/README.md`).
const WEB_PORT = 4033;
const API_PORT = 4133;
const API = `http://127.0.0.1:${API_PORT}`;

export default defineConfig({
  testDir: "e2e",
  testIgnore: "playables.spec.ts",
  // Traces and failure artefacts stay out of git.
  outputDir: "../../node_modules/.cache/drop-fuse-e2e-results",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 120_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: { baseURL: `http://127.0.0.1:${WEB_PORT}`, trace: "retain-on-failure" },
  projects: [
    {
      name: "phone-390x844",
      use: {
        browserName: "chromium",
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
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
