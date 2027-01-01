import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const SRC_DIR = join(import.meta.dirname, "..", "src");
const FORBIDDEN_TOKENS = [
  "@babylonjs",
  "window",
  "document",
  "Date.now",
  "performance.now",
  "Math.random",
  "Math.sin",
  "Math.cos",
  "Math.atan",
  "Math.asin",
  "localStorage",
];

function listSourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return listSourceFiles(full);
    return full.endsWith(".ts") ? [full] : [];
  });
}

describe("core purity", () => {
  const files = listSourceFiles(SRC_DIR);

  it("finds source files to scan", () => {
    expect(files.length).toBeGreaterThan(0);
  });

  for (const token of FORBIDDEN_TOKENS) {
    it(`src never references ${token}`, () => {
      // Whole words, so that "windows" on a building is not the browser's global.
      const word = new RegExp(`\\b${token.replace(".", "\\.")}\\b`);
      const offenders = files.filter((file) => word.test(readFileSync(file, "utf8")));
      expect(offenders).toEqual([]);
    });
  }
});
