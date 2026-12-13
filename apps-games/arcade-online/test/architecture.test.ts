import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(import.meta.dirname, "..", "src");

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });

describe("arcade-online stays generic", () => {
  const sources = files(SRC).map((path) => ({ path, text: readFileSync(path, "utf8") }));

  it("imports nothing from chess or from any game package", () => {
    for (const { path, text } of sources) {
      const imports = [...text.matchAll(/from\s+"([^"]+)"/g)].map((match) => match[1] as string);
      for (const spec of imports) {
        expect(spec, path).not.toMatch(/chess/);
        expect(spec, path).not.toMatch(/@web-games\/(?!kit$|arcade-contract$)/);
        expect(spec, path).not.toMatch(/apps-games/);
      }
    }
  });

  it("hard-codes no game id, key prefix or store name", () => {
    for (const { path, text } of sources) {
      expect(text, path).not.toMatch(
        /tide-tiles|hex-hive|drop-fuse|merge-trails|element-forge|chess\./i,
      );
    }
  });

  it("keeps every file short", () => {
    for (const { path, text } of sources) {
      expect(text.split("\n").length, path).toBeLessThan(400);
    }
  });
});
