import { MAX_TIER } from "@web-games/hex-hive-core";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "../src/theme/contrast";
import { CONTRAST_THEME, HONEY_THEME, PALETTE, TILE_FILLS, tileColors } from "../src/theme/palette";

const AA = 4.5;

describe("text contrast", () => {
  for (const palette of ["honey", "safe"] as const) {
    it(`the number on every ${palette} tile is at least ${AA}:1`, () => {
      for (let tier = 1; tier <= MAX_TIER; tier += 1) {
        const { fill, text } = tileColors(tier, palette);
        expect(contrastRatio(fill, text), `${palette} tier ${tier}`).toBeGreaterThanOrEqual(AA);
      }
    });

    it(`has a distinct fill for each of the ${MAX_TIER} tiers in the ${palette} palette`, () => {
      expect(new Set(TILE_FILLS[palette]).size).toBe(MAX_TIER);
      expect(TILE_FILLS[palette]).toHaveLength(MAX_TIER);
    });
  }

  for (const [name, theme] of [
    ["honey", HONEY_THEME],
    ["high contrast", CONTRAST_THEME],
  ] as const) {
    it(`${name} theme: body, muted, button and danger text pass`, () => {
      expect(contrastRatio(theme.colorText, theme.colorBackground)).toBeGreaterThanOrEqual(AA);
      expect(contrastRatio(theme.colorText, theme.colorSurface)).toBeGreaterThanOrEqual(AA);
      expect(contrastRatio(theme.colorText, theme.colorSurfaceRaised)).toBeGreaterThanOrEqual(AA);
      expect(contrastRatio(theme.colorTextMuted, theme.colorBackground)).toBeGreaterThanOrEqual(AA);
      expect(contrastRatio(theme.colorTextMuted, theme.colorSurface)).toBeGreaterThanOrEqual(AA);
      expect(contrastRatio(theme.colorAccentText, theme.colorAccent)).toBeGreaterThanOrEqual(AA);
      expect(contrastRatio(theme.colorAccentText, theme.colorDanger)).toBeGreaterThanOrEqual(AA);
      expect(contrastRatio(theme.colorAccent, theme.colorBackground)).toBeGreaterThanOrEqual(AA);
    });
  }

  it("keeps the tile outline visible against the empty cells (3:1 for non-text)", () => {
    expect(contrastRatio(PALETTE.cream, PALETTE.slot)).toBeGreaterThanOrEqual(3);
  });
});
