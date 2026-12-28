import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GAME_TITLE } from "../../two-player-shared/src/brand";
import config from "../capacitor.config";

const APP_DIR = join(import.meta.dirname, "..");
const read = (file: string): string => readFileSync(join(APP_DIR, file), "utf8");

describe("two-player app config", () => {
  it("identifies the app and serves the bundled build", () => {
    expect(config.appId).toBe("app.w3dev.twoplayer");
    expect(config.webDir).toBe("dist");
    expect(config.server?.url).toBeUndefined();
  });

  it("takes the app name and the page title from brand.ts", () => {
    expect(GAME_TITLE).toBe("Thumbfoolery");
    expect(config.appName).toBe(GAME_TITLE);
    const html = read("index.html");
    expect(html).toContain(`<title>${GAME_TITLE}</title>`);
    expect(html).toContain("needs JavaScript");
  });

  it("declares every dependency later steps need, exact-pinned, with workspace dependencies", () => {
    const pkg = JSON.parse(read("package.json")) as {
      dependencies: Record<string, string>;
      devDependencies: Record<string, string>;
      scripts: Record<string, string>;
    };
    expect(Object.keys(pkg.dependencies).sort()).toEqual([
      "@capacitor/android",
      "@capacitor/app",
      "@capacitor/core",
      "@capacitor/haptics",
      "@capacitor/ios",
      "@capacitor/preferences",
      "@capacitor/screen-orientation",
      "@capacitor/share",
      "@capacitor/status-bar",
      "@fontsource/bungee",
      "@fontsource/chakra-petch",
      "@fontsource/dm-sans",
      "@fontsource/fredoka",
      "@fontsource/lilita-one",
      "@fontsource/young-serif",
      "@repo/duo-protocol",
      "@web-games/chess-core",
      "@web-games/kit",
      "@web-games/two-player-core",
      "jsqr",
      "posthog-js",
      "preact",
      "qrcode",
    ]);
    expect(pkg.devDependencies["@playwright/test"]).toBe("1.66.0");
    for (const ranges of [pkg.dependencies, pkg.devDependencies]) {
      for (const [name, range] of Object.entries(ranges)) {
        if (name === "@repo/duo-protocol") expect(range).toBe("workspace:*");
        else if (!name.startsWith("@web-games/")) expect(range).toMatch(/^\d+\.\d+\.\d+$/);
      }
    }
    expect(pkg.scripts.dev).toBe("vite");
    expect(read("vite.config.ts")).toContain("port: 4041");
  });

  it("is portrait only", () => {
    expect(read("main.tsx")).toContain("lockPortrait: true");
  });
});
