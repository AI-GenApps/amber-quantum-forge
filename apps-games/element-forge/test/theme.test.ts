import { ELEMENT_COUNT } from "@web-games/element-forge-core";
import { describe, expect, it } from "vitest";
import { contrastRatio, inkFor } from "../src/theme/contrast";
import {
  BASE_TILES,
  BASE_TOKENS,
  COLORBLIND_TILES,
  CONTRAST_TILES,
  CONTRAST_TOKENS,
} from "../src/theme/palette";
import { themeFor, tileVars } from "../src/theme/tokens";

const textPairs = (tokens: typeof BASE_TOKENS): [string, string, string][] => [
  ["text on background", tokens.colorText, tokens.colorBackground],
  ["text on surface", tokens.colorText, tokens.colorSurface],
  ["text on raised", tokens.colorText, tokens.colorSurfaceRaised],
  ["muted on background", tokens.colorTextMuted, tokens.colorBackground],
  ["muted on surface", tokens.colorTextMuted, tokens.colorSurface],
  ["muted on raised", tokens.colorTextMuted, tokens.colorSurfaceRaised],
  ["accent text on accent", tokens.colorAccentText, tokens.colorAccent],
  ["accent text on danger", tokens.colorAccentText, tokens.colorDanger],
  ["accent on surface", tokens.colorAccent, tokens.colorSurface],
  ["success on surface", tokens.colorSuccess, tokens.colorSurface],
  ["focus link on background", tokens.colorFocus, tokens.colorBackground],
];

describe("contrast", () => {
  for (const [name, tokens] of [
    ["normal", BASE_TOKENS],
    ["high contrast", CONTRAST_TOKENS],
  ] as const) {
    it(`keeps all ${name} text at 4.5:1 or better`, () => {
      for (const [label, foreground, background] of textPairs(tokens)) {
        expect(contrastRatio(foreground, background), `${name}: ${label}`).toBeGreaterThanOrEqual(
          4.5,
        );
      }
    });
  }

  it("keeps borders and focus rings visible (3:1)", () => {
    for (const tokens of [BASE_TOKENS, CONTRAST_TOKENS]) {
      expect(contrastRatio(tokens.colorBorder, tokens.colorBackground)).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(tokens.colorFocus, tokens.colorBackground)).toBeGreaterThanOrEqual(3);
    }
  });

  it("picks readable text for every tile colour in every palette", () => {
    for (const palette of [BASE_TILES, CONTRAST_TILES, COLORBLIND_TILES]) {
      expect(palette.fills).toHaveLength(ELEMENT_COUNT);
      for (const fill of [...palette.fills, palette.catalyst]) {
        expect(contrastRatio(inkFor(fill), fill)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("keeps the colour-blind tiles apart from their neighbours", () => {
    const fills = COLORBLIND_TILES.fills;
    expect(new Set(fills).size).toBe(fills.length);
    for (let tier = 1; tier < fills.length; tier += 1) {
      expect(contrastRatio(fills[tier] as string, fills[tier - 1] as string)).toBeGreaterThan(1.3);
    }
  });
});

describe("theme choice", () => {
  it("high contrast swaps the interface, colour-blind swaps the tiles", () => {
    expect(themeFor({ highContrast: false, colorBlind: false }).tokens).toBe(BASE_TOKENS);
    expect(themeFor({ highContrast: true, colorBlind: false }).tokens).toBe(CONTRAST_TOKENS);
    expect(themeFor({ highContrast: true, colorBlind: false }).tiles).toBe(CONTRAST_TILES);
    expect(themeFor({ highContrast: false, colorBlind: true }).tiles).toBe(COLORBLIND_TILES);
    expect(themeFor({ highContrast: true, colorBlind: true }).tiles).toBe(COLORBLIND_TILES);
  });

  it("exposes a fill and an ink variable per tier and for the catalyst", () => {
    const vars = tileVars(BASE_TILES);
    for (let tier = 0; tier < ELEMENT_COUNT; tier += 1) {
      expect(vars[`--ef-tile-${tier}`]).toBe(BASE_TILES.fills[tier]);
      expect(vars[`--ef-ink-${tier}`]).toBeDefined();
    }
    expect(vars["--ef-tile-catalyst"]).toBe(BASE_TILES.catalyst);
  });
});
