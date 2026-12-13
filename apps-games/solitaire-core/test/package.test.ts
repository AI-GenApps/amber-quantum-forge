import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const pkg = JSON.parse(readFileSync(join(import.meta.dirname, "..", "package.json"), "utf8")) as {
  name: string;
  dependencies?: Record<string, string>;
  devDependencies: Record<string, string>;
};

describe("solitaire-core package", () => {
  it("is named for the workspace and has no runtime dependencies", () => {
    expect(pkg.name).toBe("@web-games/solitaire-core");
    expect(pkg.dependencies).toBeUndefined();
  });

  it("exact-pins its dev dependencies", () => {
    for (const range of Object.values(pkg.devDependencies)) {
      expect(range).toMatch(/^\d+\.\d+\.\d+$/);
    }
  });
});
