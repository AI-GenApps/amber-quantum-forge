import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as {
  name: string;
  exports: Record<string, string>;
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
  scripts: Record<string, string>;
};

describe("two-player-core package", () => {
  it("is named for the workspace", () => {
    expect(pkg.name).toBe("@web-games/two-player-core");
  });

  it("exposes every documented subpath as source, so later steps never edit package.json", () => {
    expect(pkg.exports).toEqual({
      ".": "./src/index.ts",
      "./match": "./src/match/index.ts",
      "./bot": "./src/bot/index.ts",
      "./input": "./src/input/index.ts",
      "./loop": "./src/loop/index.ts",
      "./harness": "./src/harness/index.ts",
      "./kits/*": "./src/kits/*/index.ts",
      "./games/*": "./src/games/*/index.ts",
      "./room": "./src/room/index.ts",
    });
  });

  it("has an index.ts in every documented folder", () => {
    for (const dir of ["", "match", "bot", "input", "loop", "harness", "room"]) {
      expect(existsSync(join(ROOT, "src", dir, "index.ts")), dir).toBe(true);
    }
    for (const kit of ["grid", "card", "physics", "aim", "reaction"]) {
      expect(existsSync(join(ROOT, "src", "kits", kit, "index.ts")), kit).toBe(true);
    }
  });

  it("declares the shared kit and the chess rules, and exact-pins dev dependencies", () => {
    expect(Object.keys(pkg.dependencies).sort()).toEqual([
      "@web-games/chess-core",
      "@web-games/kit",
    ]);
    for (const range of Object.values(pkg.devDependencies)) {
      expect(range).toMatch(/^\d+\.\d+\.\d+$/);
    }
  });

  it("has test, coverage, typecheck and build scripts", () => {
    expect(pkg.scripts.test).toBe("vitest run");
    expect(pkg.scripts["test:coverage"]).toBe("vitest run --coverage");
    expect(pkg.scripts.typecheck).toBe("tsc --noEmit");
    expect(pkg.scripts.build).toBe("tsc -p tsconfig.build.json");
  });
});
