import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:8793";
export default defineConfig({
  testDir: "online-e2e",
  outputDir: "../../node_modules/.cache/duo-e2e",
  workers: 1,
  timeout: 90000,
  use: { baseURL, viewport: { width: 390, height: 844 } },
  webServer: {
    command: "cd ../../apps/duo-worker && bunx wrangler dev --local --env local --port 8793",
    url: baseURL,
    timeout: 45000,
  },
});
