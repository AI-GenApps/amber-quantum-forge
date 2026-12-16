import { defineConfig } from "@playwright/test";

const WEB_PORT = 4036;
/// A second Vite server with online play switched on, next to the arcade dev backend (the real arcade
/// routes on an in-memory store, with a stand-in for Firebase sign-in: no database, Firebase project or
/// Vercel env is touched). Specs that need the backend use `ONLINE_PORT`; every other spec runs against the
/// plain server on `WEB_PORT`, which has no env at all and proves the "not configured" build.
const ONLINE_PORT = 4037;
/// The production build (with its service worker), built into a cache folder and served by `vite preview`.
/// The offline spec uses it: the dev servers above have no service worker.
const PROD_PORT = 4038;
const PROD_DIST = "../../node_modules/.cache/crowd-cannon-e2e-dist";
const API_PORT = 4136;
const API = `http://127.0.0.1:${API_PORT}`;

/// The same specs run on a phone-sized and a desktop-sized viewport.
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
  webServer: [
    {
      command: `bunx vite --host 127.0.0.1 --port ${WEB_PORT} --strictPort`,
      url: `http://127.0.0.1:${WEB_PORT}`,
      reuseExistingServer: false,
      timeout: 90_000,
    },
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
      command: `bunx vite --host 127.0.0.1 --port ${ONLINE_PORT} --strictPort`,
      url: `http://127.0.0.1:${ONLINE_PORT}`,
      reuseExistingServer: false,
      timeout: 90_000,
      env: { VITE_API_BASE_URL: API, VITE_ONLINE_FAKE_AUTH: "1" },
    },
    {
      command: `bunx vite build --outDir ${PROD_DIST} --emptyOutDir && bunx vite preview --host 127.0.0.1 --port ${PROD_PORT} --strictPort --outDir ${PROD_DIST}`,
      url: `http://127.0.0.1:${PROD_PORT}`,
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
});
