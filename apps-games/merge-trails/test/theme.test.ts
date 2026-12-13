import { MAX_TIER } from "@web-games/merge-trails-core";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "../src/theme/contrast";
import {
  CONTRAST_TOKENS,
  KEY_COLOUR,
  NORMAL_TOKENS,
  PALETTE,
  paletteFor,
  TILE_RAMPS,
  tileColour,
} from "../src/theme/palette";

describe("contrast", () => {
  it("keeps tile text at 4.5:1 or better in every palette", () => {
    for (const palette of ["normal", "steady"] as const) {
      for (let tier = 1; tier <= MAX_TIER; tier += 1) {
        const colour = tileColour(tier, palette);
        expect(
          contrastRatio(colour.bg, colour.fg),
          `${palette} tier ${tier}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
    expect(contrastRatio(KEY_COLOUR.bg, KEY_COLOUR.fg)).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps interface text at 4.5:1 on every surface, in both themes", () => {
    for (const tokens of [NORMAL_TOKENS, CONTRAST_TOKENS]) {
      for (const surface of [
        tokens.colorBackground,
        tokens.colorSurface,
        tokens.colorSurfaceRaised,
      ]) {
        expect(contrastRatio(tokens.colorText, surface)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(tokens.colorTextMuted, surface)).toBeGreaterThanOrEqual(4.5);
      }
      expect(contrastRatio(tokens.colorAccentText, tokens.colorAccent)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(tokens.colorAccentText, tokens.colorDanger)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(tokens.colorAccent, tokens.colorSurface)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(tokens.colorFocus, tokens.colorBackground)).toBeGreaterThanOrEqual(3);
    }
  });

  it("keeps tiles distinct from the board", () => {
    for (const palette of ["normal", "steady"] as const) {
      for (const colour of TILE_RAMPS[palette]) {
        expect(contrastRatio(colour.bg, "#243540")).toBeGreaterThanOrEqual(1.5);
      }
    }
    expect(PALETTE.forest).toBe(NORMAL_TOKENS.colorBackground);
  });

  it("orders the colour-blind ramp by lightness so tiers read without hue", () => {
    const steady = TILE_RAMPS.steady.map((colour) => contrastRatio(colour.bg, "#000000"));
    for (let i = 1; i < steady.length; i += 1) {
      expect(steady[i] as number).toBeLessThan(steady[i - 1] as number);
    }
  });

  it("uses the steady ramp for colour-blind and high-contrast players", () => {
    expect(paletteFor(false, false)).toBe("normal");
    expect(paletteFor(true, false)).toBe("steady");
    expect(paletteFor(false, true)).toBe("steady");
  });
});
