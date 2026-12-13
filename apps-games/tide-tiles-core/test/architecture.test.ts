import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(import.meta.dirname, "..", "src");
const files = readdirSync(SRC).filter((f) => f.endsWith(".ts"));

describe("the core is headless and pure", () => {
  it("imports only the arcade contract and its own files", () => {
    expect(files.length).toBeGreaterThan(4);
    for (const file of files) {
      const text = readFileSync(join(SRC, file), "utf8");
      const specs = [...text.matchAll(/from "([^"]+)"/g)].map((m) => m[1] as string);
      for (const spec of specs) {
        expect([file, spec.startsWith("./") || spec === "@web-games/arcade-contract"]).toEqual([
          file,
          true,
        ]);
      }
    }
  });

  it("uses no clock, Math.random, DOM, storage or network", () => {
    const banned =
      /\b(Date\.now|new Date\(|Math\.random|document\.|window\.|localStorage|sessionStorage|fetch\(|XMLHttpRequest|WebSocket|process\.|performance\.now)/;
    for (const file of files) {
      expect([file, banned.test(readFileSync(join(SRC, file), "utf8"))]).toEqual([file, false]);
    }
  });

  it("has no stub left", () => {
    expect(files).not.toContain("stub.ts");
    for (const file of files) {
      expect(readFileSync(join(SRC, file), "utf8").toLowerCase()).not.toContain("stub");
    }
  });
});
