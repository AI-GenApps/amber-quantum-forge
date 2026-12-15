import { defineConfig } from "@playwright/test";

const WEB_PORT = 4036;

/// The game is offline in this milestone: it only needs the Vite dev server (no backend). The same specs run on a
/// phone-sized and a desktop-sized viewport.
export default defineConfig({
  testDir: "e2e",
  // Traces and failure artefacts stay out of git.
  outputDir: "../../node_modules/.cache/crowd-cannon-e2e-results",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 120_000,
  expect: { timeout: 15_000 },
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
  webServer: {
    command: `bunx vite --host 127.0.0.1 --port ${WEB_PORT} --strictPort`,
    url: `http://127.0.0.1:${WEB_PORT}`,
    reuseExistingServer: false,
    timeout: 90_000,
  },
});
