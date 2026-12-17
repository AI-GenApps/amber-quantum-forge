import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GAME_BACKGROUND, GAME_TAGLINE, GAME_TITLE, PALETTE } from "../src/brand";

const root = join(import.meta.dirname, "..");
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as {
  name: string;
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
};

describe("crowd-cannon package", () => {
  it("is the workspace app and pins pixi.js exactly", () => {
    expect(pkg.name).toBe("@web-games/crowd-cannon");
    expect(pkg.dependencies["pixi.js"]).toBe("8.23.0");
    expect(pkg.dependencies["@web-games/crowd-cannon-core"]).toBe("workspace:*");
  });

  it("is a Capacitor app (Android and iOS) with the same plugin set and versions as Merge Trails", () => {
    const mergeTrails = JSON.parse(
      readFileSync(join(root, "..", "merge-trails", "package.json"), "utf8"),
    ) as { dependencies: Record<string, string> };
    const plugins = Object.keys(mergeTrails.dependencies).filter((name) =>
      name.startsWith("@capacitor"),
    );
    expect(plugins.length).toBeGreaterThan(5);
    for (const name of plugins)
      expect(pkg.dependencies[name], name).toBe(mergeTrails.dependencies[name]);
    expect(pkg.devDependencies["@capacitor/cli"]).toBeDefined();
    expect(pkg.devDependencies["@capacitor/assets"]).toBeDefined();
  });

  it("exact-pins every external dependency", () => {
    for (const [name, range] of Object.entries({ ...pkg.dependencies, ...pkg.devDependencies })) {
      if (range === "workspace:*") continue;
      expect(range, name).toMatch(/^\d+\.\d+\.\d+$/);
    }
  });
});

describe("brand", () => {
  it("is the single source of the name used by index.html", () => {
    expect(GAME_TITLE).toBe("Glimmerhorn");
    expect(GAME_TAGLINE.length).toBeGreaterThan(0);
    const html = readFileSync(join(root, "index.html"), "utf8");
    expect(html).toContain(`<title>${GAME_TITLE}</title>`);
    expect(html.toLowerCase()).toContain(GAME_BACKGROUND.toLowerCase());
  });

  it("has a hex palette", () => {
    for (const value of Object.values(PALETTE)) expect(value).toMatch(/^#[0-9A-F]{6}$/i);
  });
});
