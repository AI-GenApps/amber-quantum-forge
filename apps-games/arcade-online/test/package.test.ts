import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PACKAGE_NAME, version } from "../src/index";

const pkg = JSON.parse(readFileSync(join(import.meta.dirname, "..", "package.json"), "utf8")) as {
  name: string;
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
};

describe("arcade-online package", () => {
  it("is named for the workspace", () => {
    expect(pkg.name).toBe(PACKAGE_NAME);
    expect(version).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it("declares every dependency the online client needs, pinned like chess", () => {
    expect(Object.keys(pkg.dependencies).sort()).toEqual([
      "@capacitor-firebase/authentication",
      "@capacitor/core",
      "@web-games/arcade-contract",
      "@web-games/kit",
      "firebase",
      "preact",
    ]);
    for (const [name, range] of Object.entries(pkg.dependencies)) {
      if (!name.startsWith("@web-games/")) expect(range).toMatch(/^\d+\.\d+\.\d+$/);
    }
    for (const range of Object.values(pkg.devDependencies)) {
      expect(range).toMatch(/^\d+\.\d+\.\d+$/);
    }
  });
});
