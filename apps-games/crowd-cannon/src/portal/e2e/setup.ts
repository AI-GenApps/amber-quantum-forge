import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "../../../../..");
export const EXTRACTED = join(ROOT, "node_modules/.cache/portals-e2e");
/** A backend and Firebase key set in the environment: a portal build must still ignore them. */
export const SENTINEL_API = "https://sentinel-api.invalid";

/**
 * Builds every portal's ZIP with the real packager (with backend and Firebase variables set in the
 * environment on purpose) and unpacks each into a folder with the system `unzip`, so the tests load
 * exactly what would be uploaded.
 */
export default function globalSetup(): void {
  rmSync(EXTRACTED, { recursive: true, force: true });
  execFileSync("bun", [join(ROOT, "scripts/portals/package.ts"), "build", "all"], {
    cwd: ROOT,
    stdio: "inherit",
    env: {
      ...process.env,
      VITE_API_BASE_URL: SENTINEL_API,
      VITE_FIREBASE_API_KEY: "sentinel-key",
      VITE_FIREBASE_AUTH_DOMAIN: "sentinel.invalid",
      VITE_FIREBASE_PROJECT_ID: "sentinel",
      VITE_FIREBASE_APP_ID: "sentinel",
    },
  });
  for (const portal of ["playgama", "crazygames", "itch", "youtube"]) {
    const target = join(EXTRACTED, portal);
    mkdirSync(target, { recursive: true });
    execFileSync(
      "unzip",
      [
        "-q",
        join(ROOT, `node_modules/.cache/portals/${portal}/glimmerhorn-${portal}.zip`),
        "-d",
        target,
      ],
      { stdio: "inherit" },
    );
  }
}
