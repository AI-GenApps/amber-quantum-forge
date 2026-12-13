import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import config from "../capacitor.config";
import { GAME_TAGLINE, GAME_TITLE } from "../src/brand";

const APP_DIR = join(import.meta.dirname, "..");

describe("element-forge capacitor config", () => {
  it("identifies the app and serves the bundled build", () => {
    expect(config.appId).toBe("app.w3dev.elementforge");
    expect(config.appName).toBe(GAME_TITLE);
    expect(GAME_TAGLINE.length).toBeGreaterThan(0);
    expect(config.webDir).toBe("dist");
    expect(config.server?.url).toBeUndefined();
  });

  it("locks portrait at startup through the kit lifecycle", () => {
    const main = readFileSync(join(APP_DIR, "src/main.tsx"), "utf8");
    expect(main).toContain("lockPortrait: true");
  });

  it("serves the dev server on its assigned port", () => {
    const vite = readFileSync(join(APP_DIR, "vite.config.ts"), "utf8");
    expect(vite).toContain("port: 4035");
  });

  it("exact-pins dependencies and declares everything later milestones need", () => {
    const pkg = JSON.parse(readFileSync(join(APP_DIR, "package.json"), "utf8")) as {
      dependencies: Record<string, string>;
      devDependencies: Record<string, string>;
      scripts: Record<string, string>;
    };
    for (const name of [
      "@capacitor-firebase/authentication",
      "@capacitor/core",
      "@web-games/arcade-contract",
      "@web-games/arcade-online",
      "@web-games/element-forge-core",
      "@web-games/kit",
      "firebase",
      "preact",
    ]) {
      expect(pkg.dependencies[name]).toBeDefined();
    }
    expect(pkg.devDependencies["@playwright/test"]).toBeDefined();
    expect(pkg.devDependencies.sharp).toBeDefined();
    for (const script of ["dev", "build", "test", "typecheck", "e2e", "cap:sync"]) {
      expect(pkg.scripts[script]).toBeDefined();
    }
    for (const [name, range] of Object.entries(pkg.dependencies)) {
      if (!name.startsWith("@web-games/")) expect(range).toMatch(/^\d+\.\d+\.\d+$/);
    }
  });
});
