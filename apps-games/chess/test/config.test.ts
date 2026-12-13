import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import config from "../capacitor.config";
import { GAME_TITLE } from "../src/brand";

const APP_DIR = join(import.meta.dirname, "..");

describe("chess capacitor config", () => {
  it("identifies the app and serves the bundled build", () => {
    expect(config.appId).toBe("app.w3dev.chess");
    expect(config.appName).toBe(GAME_TITLE);
    expect(config.webDir).toBe("dist");
    expect(config.server?.url).toBeUndefined();
  });

  it("locks portrait at startup through the kit lifecycle", () => {
    const main = readFileSync(join(APP_DIR, "src/main.tsx"), "utf8");
    expect(main).toContain("lockPortrait: true");
  });

  it("uses exact-pinned dependencies with no extra runtime packages", () => {
    const pkg = JSON.parse(readFileSync(join(APP_DIR, "package.json"), "utf8")) as {
      dependencies: Record<string, string>;
    };
    const names = Object.keys(pkg.dependencies).sort();
    expect(names).toEqual([
      "@capacitor-firebase/authentication",
      "@capacitor/android",
      "@capacitor/app",
      "@capacitor/core",
      "@capacitor/haptics",
      "@capacitor/ios",
      "@capacitor/preferences",
      "@capacitor/screen-orientation",
      "@capacitor/share",
      "@capacitor/status-bar",
      "@web-games/chess-core",
      "@web-games/chess-engine",
      "@web-games/kit",
      "firebase",
      "preact",
    ]);
    for (const [name, range] of Object.entries(pkg.dependencies)) {
      if (!name.startsWith("@web-games/")) expect(range).toMatch(/^\d+\.\d+\.\d+$/);
    }
  });
});
