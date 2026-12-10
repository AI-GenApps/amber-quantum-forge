import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(import.meta.dirname, "..", "src");

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });

const FORBIDDEN = [
  "window",
  "document",
  "Date.now",
  "performance.now",
  "Math.random",
  "localStorage",
  "sessionStorage",
  "setTimeout",
  "@web-games/kit",
];

describe("core purity", () => {
  const sources = files(SRC).filter((path) => path.endsWith(".ts"));

  it("finds the source files", () => {
    expect(sources.length).toBeGreaterThan(15);
  });

  it.each(FORBIDDEN)("src never mentions %s", (token) => {
    const offenders = sources.filter((path) => readFileSync(path, "utf8").includes(token));
    expect(offenders).toEqual([]);
  });

  it("keeps every source file within 300 lines", () => {
    for (const path of sources) {
      const lines = readFileSync(path, "utf8").split("\n").length;
      expect({ path, ok: lines <= 301 }).toEqual({ path, ok: true });
    }
  });

  it("uses no any and no source comments", () => {
    for (const path of sources) {
      const text = readFileSync(path, "utf8");
      expect(/:\s*any\b|\bas any\b|<any>/.test(text)).toBe(false);
      expect(/^\s*\/\/|\/\*/m.test(text)).toBe(false);
    }
  });

  it("declares no runtime dependency", () => {
    const pkg = JSON.parse(readFileSync(join(SRC, "..", "package.json"), "utf8")) as {
      dependencies?: Record<string, string>;
    };
    expect(pkg.dependencies).toBeUndefined();
  });
});
