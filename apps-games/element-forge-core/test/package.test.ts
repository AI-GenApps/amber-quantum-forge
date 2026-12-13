import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const pkg = JSON.parse(readFileSync(join(import.meta.dirname, "..", "package.json"), "utf8")) as {
  name: string;
  dependencies?: Record<string, string>;
  devDependencies: Record<string, string>;
  scripts: Record<string, string>;
};

describe("element-forge-core package", () => {
  it("is named for the workspace and depends only on the arcade contract", () => {
    expect(pkg.name).toBe("@web-games/element-forge-core");
    expect(Object.keys(pkg.dependencies ?? {})).toEqual(["@web-games/arcade-contract"]);
  });

  it("exact-pins its dev dependencies and has a coverage script", () => {
    for (const range of Object.values(pkg.devDependencies)) {
      expect(range).toMatch(/^\d+\.\d+\.\d+$/);
    }
    expect(pkg.scripts["test:coverage"]).toBe("vitest run --coverage");
  });
});
