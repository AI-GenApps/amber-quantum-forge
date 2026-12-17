import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(import.meta.dirname, "..", "src");
const BROWSER_ONLY =
  /\b(document|window|localStorage|navigator|requestAnimationFrame|HTMLElement)\b/;
const RUNTIME_KIT_IMPORT = /^\s*import\s+(?!type\b)[^;]*from\s+"@web-games\/kit"/m;

const sourceFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(entry.name) ? [path] : [];
  });

describe("core purity", () => {
  it("uses no browser API and takes only types from the kit", () => {
    for (const file of sourceFiles(SRC)) {
      const text = readFileSync(file, "utf8");
      expect(text, file).not.toMatch(BROWSER_ONLY);
      expect(text, file).not.toMatch(RUNTIME_KIT_IMPORT);
    }
  });
});
