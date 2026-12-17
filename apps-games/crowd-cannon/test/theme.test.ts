import { describe, expect, it } from "vitest";
import { PALETTE } from "../src/brand";
import { CONTRAST_TOKENS } from "../src/theme/appearance";
import { contrastRatio } from "../src/theme/contrast";
import { THEME_TOKENS } from "../src/theme/tokens";

const MIN = 4.5;

/** Pairs of (text colour, background) the screens really use. */
const pairs = (t: typeof THEME_TOKENS): readonly [string, string, string][] => [
  ["text on background", t.colorText, t.colorBackground],
  ["text on surface", t.colorText, t.colorSurface],
  ["text on raised surface", t.colorText, t.colorSurfaceRaised],
  ["muted on background", t.colorTextMuted, t.colorBackground],
  ["muted on surface", t.colorTextMuted, t.colorSurface],
  ["muted on raised surface", t.colorTextMuted, t.colorSurfaceRaised],
  ["accent text on accent", t.colorAccentText, t.colorAccent],
  ["accent on background", t.colorAccent, t.colorBackground],
  ["danger on background", t.colorDanger, t.colorBackground],
  ["success on surface", t.colorSuccess, t.colorSurface],
];

describe("contrast", () => {
  for (const [name, tokens] of [
    ["default", THEME_TOKENS],
    ["high contrast", CONTRAST_TOKENS],
  ] as const) {
    it(`${name} palette: every text pair is at least ${MIN}:1`, () => {
      for (const [label, fg, bg] of pairs(tokens)) {
        expect(contrastRatio(fg, bg), `${label} (${fg} on ${bg})`).toBeGreaterThanOrEqual(MIN);
      }
    });
  }

  it("high contrast is stronger than the default for body text", () => {
    expect(
      contrastRatio(CONTRAST_TOKENS.colorText, CONTRAST_TOKENS.colorBackground),
    ).toBeGreaterThan(contrastRatio(THEME_TOKENS.colorText, THEME_TOKENS.colorBackground));
  });

  it("the brand text colours read on the night background", () => {
    expect(contrastRatio(PALETTE.text, PALETTE.night)).toBeGreaterThanOrEqual(7);
  });

  it("computes the extremes", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 0);
    expect(contrastRatio("#777777", "#777777")).toBe(1);
  });
});
