import { defineConfig } from "@playwright/test";

/** E2E_PORT lets several local runs share one checkout. */
const WEB_PORT = Number(process.env.E2E_PORT ?? 4051);

export default defineConfig({
  testDir: "e2e",
  // Traces and failure artefacts stay out of git.
  outputDir: `../../node_modules/.cache/two-player-e2e-results${WEB_PORT === 4051 ? "" : `-${WEB_PORT}`}`,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: { baseURL: `http://127.0.0.1:${WEB_PORT}`, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
  webServer: {
    command: `bunx vite --host 127.0.0.1 --port ${WEB_PORT} --strictPort`,
    url: `http://127.0.0.1:${WEB_PORT}`,
    reuseExistingServer: false,
    timeout: 90_000,
  },
});
