import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:8793";
const savedURL = "http://127.0.0.1:8794";
const worker = "cd ../../apps/duo-worker && bunx wrangler dev --local --env local";
export default defineConfig({
  testDir: "online-e2e",
  outputDir: "../../node_modules/.cache/duo-e2e",
  workers: 1,
  timeout: 90000,
  use: { baseURL, viewport: { width: 390, height: 844 } },
  projects: [
    { name: "party-2", testIgnore: "**/saved*.spec.ts" },
    {
      name: "party-4",
      testMatch: [
        "**/saved*.spec.ts",
        "**/party.spec.ts",
        "**/change.spec.ts",
        "**/resume.spec.ts",
      ],
      use: { baseURL: savedURL },
    },
  ],
  webServer: [
    { command: worker + " --port 8793 --var SAVED_ROOMS:false", url: baseURL, timeout: 45000 },
    {
      command:
        worker +
        " --port 8794 --define HOUSIE_TEST_MS:250 --inspector-port 9235 --persist-to ../../node_modules/.cache/duo-saved",
      url: savedURL,
      timeout: 45000,
    },
  ],
});
