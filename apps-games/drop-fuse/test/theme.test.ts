import { describe, expect, it } from "vitest";
import { contrastRatio, labelColor } from "../src/theme/contrast";
import { PALETTES, paletteFor, TIER_COUNT } from "../src/theme/palettes";

const solid = (value: string | undefined): string => {
  if (!value?.startsWith("#")) throw new Error(`not a solid colour: ${String(value)}`);
  return value;
};

describe("palettes", () => {
  for (const palette of Object.values(PALETTES)) {
    describe(palette.id, () => {
      const t = palette.tokens;

      it("has a colour for every tier", () => {
        expect(palette.tiers).toHaveLength(TIER_COUNT);
        expect(new Set(palette.tiers).size).toBe(TIER_COUNT);
      });

      it("keeps body, muted and accent text at 4.5:1 or better", () => {
        const bg = solid(t.colorBackground);
        expect(contrastRatio(solid(t.colorText), bg)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(solid(t.colorTextMuted), bg)).toBeGreaterThanOrEqual(4.5);
        expect(
          contrastRatio(solid(t.colorTextMuted), solid(t.colorSurface)),
        ).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(solid(t.colorText), solid(t.colorSurface))).toBeGreaterThanOrEqual(
          4.5,
        );
        expect(
          contrastRatio(solid(t.colorText), solid(t.colorSurfaceRaised)),
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          contrastRatio(solid(t.colorAccentText), solid(t.colorAccent)),
        ).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(solid(t.colorAccent), bg)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(solid(t.colorDanger), bg)).toBeGreaterThanOrEqual(4.5);
      });

      it("keeps every tile number at 4.5:1 on its tile", () => {
        for (const tile of palette.tiers) {
          expect(contrastRatio(labelColor(tile), tile)).toBeGreaterThanOrEqual(4.5);
        }
      });

      it("keeps tiles and the focus ring visible (3:1) on the board", () => {
        for (const tile of palette.tiers) {
          expect(contrastRatio(tile, palette.board)).toBeGreaterThanOrEqual(3);
        }
        expect(contrastRatio(solid(t.colorFocus), solid(t.colorBackground))).toBeGreaterThanOrEqual(
          3,
        );
      });
    });
  }

  it("picks high contrast over colour-blind, and the default otherwise", () => {
    expect(paletteFor({ highContrast: true, colorBlind: true }).id).toBe("highContrast");
    expect(paletteFor({ highContrast: false, colorBlind: true }).id).toBe("colorBlind");
    expect(paletteFor({ highContrast: false, colorBlind: false }).id).toBe("default");
  });
});
