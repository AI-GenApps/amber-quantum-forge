import { defineConfig } from "@playwright/test";

const PORT = 4179;
const ENTRY = `http://127.0.0.1:${PORT}/__playables/drop-fuse/`;

export default defineConfig({
  testDir: "e2e",
  testMatch: "playables.spec.ts",
  outputDir: "../../node_modules/.cache/drop-fuse-playables-e2e-results",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: { baseURL: ENTRY, trace: "retain-on-failure" },
  projects: [
    {
      name: "youtube-nested-desktop",
      use: { browserName: "chromium", viewport: { width: 1024, height: 768 } },
    },
  ],
  webServer: {
    command:
      "bun ../../scripts/games/playables.ts build drop-fuse && bun ../../scripts/games/playables-server.ts drop-fuse",
    url: ENTRY,
    reuseExistingServer: false,
    timeout: 120_000,
    env: { VITE_API_BASE_URL: "https://must-not-be-baked.example" },
  },
});
