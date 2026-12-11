import { defineConfig } from "@playwright/test";

/// Two real browsers play each other through the real API and realtime stack, on an in-memory
/// store with a stand-in for Firebase sign-in (see `e2e/README.md`). No database, Redis, Firebase
/// project or Vercel env is touched.
const API_PORT = 4101;
const WEB_PORT = 4027;
const API = `http://127.0.0.1:${API_PORT}`;

export default defineConfig({
  testDir: "e2e",
  // Traces and failure artefacts stay out of git.
  outputDir: "../../node_modules/.cache/chess-e2e-results",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 150_000,
  expect: { timeout: 15_000 },
  reporter: [["list"]],
  use: {
    baseURL: `http://127.0.0.1:${WEB_PORT}`,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
  webServer: [
    {
      command: "bun ../../packages/api/src/games/chess/dev-server.ts",
      url: `${API}/dev/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        API_JWT_SECRET: "e2e-only-secret-not-used-anywhere-else",
        CHESS_DEV_PORT: String(API_PORT),
        CHESS_INVITE_BASE_URL: `http://127.0.0.1:${WEB_PORT}`,
      },
    },
    {
      command: `bunx vite --host 127.0.0.1 --port ${WEB_PORT} --strictPort`,
      url: `http://127.0.0.1:${WEB_PORT}`,
      reuseExistingServer: false,
      timeout: 90_000,
      env: {
        VITE_API_BASE_URL: API,
        VITE_ONLINE_FAKE_AUTH: "1",
      },
    },
  ],
});
