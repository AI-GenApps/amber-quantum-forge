import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FONT_CREDITS, FONT_FACES, FONT_PRELOADS } from "../src/theme/fonts";

const ROOT = join(import.meta.dirname, "..");
const PUBLIC = join(ROOT, "public");
const MAX_FONT_BYTES = 120 * 1024;

describe("bundled fonts", () => {
  for (const face of FONT_FACES) {
    it(`ships ${face.family} as a small woff2 with its licence`, () => {
      const file = join(PUBLIC, face.src);
      expect(existsSync(file), file).toBe(true);
      const bytes = readFileSync(file);
      expect(bytes.subarray(0, 4).toString("latin1")).toBe("wOF2");
      expect(statSync(file).size).toBeLessThanOrEqual(MAX_FONT_BYTES);
      const licence = join(file, "..", "OFL.txt");
      expect(existsSync(licence), licence).toBe(true);
      expect(readFileSync(licence, "utf8")).toMatch(/SIL OPEN FONT LICENSE Version 1\.1/);
    });
  }

  it("keeps the three fonts under a combined budget", () => {
    const total = FONT_FACES.reduce((sum, face) => sum + statSync(join(PUBLIC, face.src)).size, 0);
    expect(total).toBeLessThanOrEqual(2 * MAX_FONT_BYTES);
    expect(FONT_FACES).toHaveLength(3);
  });

  it("credits all three families with a licence file that exists", () => {
    expect(FONT_CREDITS.map((credit) => credit.family)).toEqual([
      "Cinzel",
      "Inter",
      "JetBrains Mono",
    ]);
    for (const credit of FONT_CREDITS) {
      expect(existsSync(join(PUBLIC, credit.licenceFile)), credit.licenceFile).toBe(true);
      expect(credit.url).toMatch(/^https:\/\/github\.com\/google\/fonts\//);
    }
  });

  it("preloads every woff2 file from index.html", () => {
    const html = readFileSync(join(ROOT, "index.html"), "utf8");
    for (const src of FONT_PRELOADS) {
      const link = new RegExp(
        `<link[^>]*rel="preload"[^>]*href="${src.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"[^>]*>`,
      );
      const match = link.exec(html);
      expect(match, src).not.toBeNull();
      expect(match?.[0]).toContain('as="font"');
      expect(match?.[0]).toContain('type="font/woff2"');
      expect(match?.[0]).toContain("crossorigin");
    }
    expect(html).toMatch(/<html lang="en">/);
    expect(html).toContain("viewport-fit=cover");
  });
});
