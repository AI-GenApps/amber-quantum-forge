import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FONT_CREDITS, FONT_FACES, FONT_FAMILIES } from "../src/theme/fonts";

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

  it("ships nine woff2 files for seven families, each well under the per-file budget", () => {
    expect(FONT_FACES).toHaveLength(9);
    expect(FONT_FAMILIES).toHaveLength(7);
    const total = FONT_FACES.reduce((sum, face) => sum + statSync(join(PUBLIC, face.src)).size, 0);
    expect(total).toBeLessThanOrEqual(4 * MAX_FONT_BYTES);
  });

  it("credits every shipped family with an existing OFL file and a google/fonts source", () => {
    expect(FONT_CREDITS.map((credit) => credit.family).sort()).toEqual([...FONT_FAMILIES].sort());
    for (const credit of FONT_CREDITS) {
      expect(existsSync(join(PUBLIC, credit.licenceFile)), credit.licenceFile).toBe(true);
      expect(readFileSync(join(PUBLIC, credit.licenceFile), "utf8")).toMatch(
        /SIL OPEN FONT LICENSE Version 1\.1/,
      );
      expect(credit.licence).toContain("Open Font License 1.1");
      expect(credit.url).toMatch(/^https:\/\/github\.com\/google\/fonts\/tree\/main\/ofl\//);
    }
  });

  it("preloads no font from index.html: each theme's faces load on demand", () => {
    const html = readFileSync(join(ROOT, "index.html"), "utf8");
    expect(html).not.toMatch(/rel="preload"[^>]*as="font"/);
    expect(html).not.toContain("/fonts/");
    expect(html).toMatch(/<html lang="en">/);
    expect(html).toContain("viewport-fit=cover");
  });
});
