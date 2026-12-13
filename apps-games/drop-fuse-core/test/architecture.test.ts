import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const srcDir = join(import.meta.dirname, "..", "src");
const files = readdirSync(srcDir).filter((f) => f.endsWith(".ts"));

describe("the core is pure", () => {
  it("has source files", () => {
    expect(files.length).toBeGreaterThan(5);
    expect(files).not.toContain("stub.ts");
  });

  it.each(files)("%s imports only the arcade contract and its own files", (file) => {
    const text = readFileSync(join(srcDir, file), "utf8");
    const specifiers = [...text.matchAll(/from\s+"([^"]+)"/g)].map((m) => m[1] as string);
    for (const specifier of specifiers) {
      expect(specifier === "@web-games/arcade-contract" || specifier.startsWith("./")).toBe(true);
    }
  });

  it.each(files)("%s uses no clock, randomness, DOM, network or storage", (file) => {
    const text = readFileSync(join(srcDir, file), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const code = text
      .split("\n")
      .filter((line) => !line.trim().startsWith("//"))
      .join("\n");
    for (const forbidden of [
      /\bMath\.random\b/,
      /\bDate\b/,
      /\bperformance\b/,
      /\bdocument\b/,
      /\bwindow\b/,
      /\bnavigator\b/,
      /\bfetch\s*\(/,
      /\bXMLHttpRequest\b/,
      /\bWebSocket\b/,
      /\blocalStorage\b/,
      /\bsessionStorage\b/,
      /\bindexedDB\b/,
      /\bprocess\b/,
      /\brequire\s*\(/,
    ]) {
      expect(code).not.toMatch(forbidden);
    }
  });
});
