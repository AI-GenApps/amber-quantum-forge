import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import config from "../capacitor.config";
import { GAME_TAGLINE, GAME_TITLE } from "../src/brand";

const APP_DIR = join(import.meta.dirname, "..");

describe("tide-tiles capacitor config", () => {
  it("identifies the app and serves the bundled build", () => {
    expect(config.appId).toBe("app.w3dev.tidetiles");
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
    expect(vite).toContain("port: 4031");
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
      "@web-games/tide-tiles-core",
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

  it("configures native Apple and Google sign-in like chess", () => {
    expect(config.plugins?.FirebaseAuthentication).toEqual({
      skipNativeAuth: true,
      providers: ["apple.com", "google.com"],
    });
    expect(config.experimental?.ios?.spm?.packageTraits).toEqual({
      "@capacitor-firebase/authentication": ["Google"],
    });
  });

  it("documents every online variable in .env.example without a value", () => {
    const example = readFileSync(join(APP_DIR, ".env.example"), "utf8");
    for (const name of [
      "VITE_API_BASE_URL",
      "VITE_FIREBASE_API_KEY",
      "VITE_FIREBASE_AUTH_DOMAIN",
      "VITE_FIREBASE_PROJECT_ID",
      "VITE_FIREBASE_APP_ID",
      "VITE_ONLINE_FAKE_AUTH",
    ]) {
      expect(example).toMatch(new RegExp(`^${name}=$`, "m"));
    }
    expect(example).not.toMatch(/^VITE_\w+=\S/m);
  });
});
