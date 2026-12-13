import { MAX_TIER } from "@web-games/tide-tiles-core";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "../src/theme/contrast";
import { type PaletteName, paletteFor, tileColours } from "../src/theme/palettes";
import { HIGH_CONTRAST_TOKENS, SEA_TOKENS } from "../src/theme/tokens";

const PALETTES: PaletteName[] = ["sea", "colourBlind", "highContrast"];

describe("text contrast", () => {
  for (const [name, tokens] of [
    ["sea", SEA_TOKENS],
    ["high contrast", HIGH_CONTRAST_TOKENS],
  ] as const) {
    it(`${name}: text, muted text and button text read at 4.5:1 or better`, () => {
      const pairs: Array<[string, string]> = [
        [tokens.colorText, tokens.colorBackground],
        [tokens.colorText, tokens.colorSurface],
        [tokens.colorText, tokens.colorSurfaceRaised],
        [tokens.colorTextMuted, tokens.colorBackground],
        [tokens.colorTextMuted, tokens.colorSurface],
        [tokens.colorTextMuted, tokens.colorSurfaceRaised],
        [tokens.colorAccentText, tokens.colorAccent],
        [tokens.colorAccentText, tokens.colorDanger],
        [tokens.colorAccent, tokens.colorBackground],
        [tokens.colorAccent, tokens.colorSurface],
        [tokens.colorDanger, tokens.colorSurface],
      ];
      for (const [fg, bg] of pairs)
        expect(contrastRatio(fg, bg), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
    });

    it(`${name}: borders and the focus ring are visible (3:1)`, () => {
      expect(contrastRatio(tokens.colorBorder, tokens.colorBackground)).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(tokens.colorFocus, tokens.colorBackground)).toBeGreaterThanOrEqual(3);
    });
  }
});

describe("tile palettes", () => {
  for (const palette of PALETTES) {
    it(`${palette}: ${MAX_TIER} distinct tiles, each with ink at 4.5:1 or better`, () => {
      const colours = tileColours(palette);
      expect(colours).toHaveLength(MAX_TIER);
      expect(new Set(colours.map((c) => c.bg)).size).toBe(MAX_TIER);
      for (const { bg, ink } of colours) {
        expect(contrastRatio(bg, ink), `${ink} on ${bg}`).toBeGreaterThanOrEqual(4.5);
      }
    });
  }

  it("the colour-blind palette steps steadily from light to dark", () => {
    const lum = tileColours("colourBlind").map(({ bg }) => contrastRatio(bg, "#000000"));
    for (let i = 1; i < lum.length; i += 1) {
      expect(lum[i] as number).toBeLessThanOrEqual((lum[i - 1] as number) + 0.5);
    }
  });

  it("picks the palette from the settings, high contrast first", () => {
    expect(paletteFor({ highContrast: false, colourBlind: false })).toBe("sea");
    expect(paletteFor({ highContrast: false, colourBlind: true })).toBe("colourBlind");
    expect(paletteFor({ highContrast: true, colourBlind: true })).toBe("highContrast");
  });
});
