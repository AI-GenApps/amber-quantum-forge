import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import config from "../capacitor.config";
import { GAME_TITLE } from "../src/brand";

const APP_DIR = join(import.meta.dirname, "..");

describe("solitaire capacitor config", () => {
  it("identifies the app and serves the bundled build", () => {
    expect(config.appId).toBe("app.w3dev.solitaire");
    expect(config.webDir).toBe("dist");
    expect(config.server?.url).toBeUndefined();
  });

  it("takes the app name and the page title from brand.ts", () => {
    expect(config.appName).toBe(GAME_TITLE);
    const html = readFileSync(join(APP_DIR, "index.html"), "utf8");
    expect(html).toContain(`<title>${GAME_TITLE}</title>`);
    expect(html).toContain(`${GAME_TITLE} needs JavaScript`);
  });

  it("uses exact-pinned dependencies and declares every later plugin now", () => {
    const pkg = JSON.parse(readFileSync(join(APP_DIR, "package.json"), "utf8")) as {
      dependencies: Record<string, string>;
    };
    expect(Object.keys(pkg.dependencies).sort()).toEqual([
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
      "@web-games/kit",
      "@web-games/solitaire-core",
      "firebase",
      "preact",
    ]);
    for (const [name, range] of Object.entries(pkg.dependencies)) {
      if (!name.startsWith("@web-games/")) expect(range).toMatch(/^\d+\.\d+\.\d+$/);
    }
  });
});
