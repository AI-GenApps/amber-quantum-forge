import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { version } from "../src/index";

const pkg = JSON.parse(readFileSync(join(import.meta.dirname, "..", "package.json"), "utf8")) as {
  name: string;
  dependencies?: Record<string, string>;
  devDependencies: Record<string, string>;
};

describe("arcade-contract package", () => {
  it("is named for the workspace and has no runtime dependencies", () => {
    expect(pkg.name).toBe("@web-games/arcade-contract");
    expect(pkg.dependencies).toBeUndefined();
    expect(version).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it("exact-pins its dev dependencies", () => {
    for (const range of Object.values(pkg.devDependencies)) {
      expect(range).toMatch(/^\d+\.\d+\.\d+$/);
    }
  });
});
