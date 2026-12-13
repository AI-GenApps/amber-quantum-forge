import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "../src/theme/contrast";
import { FACE_STYLES, PALETTE } from "../src/theme/palette";
import { HIGH_CONTRAST_TABLE, kitTokens, TABLE_THEME_DEFS } from "../src/theme/themes";

const THEMES = [...TABLE_THEME_DEFS, HIGH_CONTRAST_TABLE];

describe("text contrast (WCAG AA, 4.5:1 for text)", () => {
  for (const theme of THEMES) {
    it(`${theme.name}: body and muted text on every surface`, () => {
      const tokens = kitTokens(theme);
      const surfaces = [tokens.colorBackground, tokens.colorSurface, tokens.colorSurfaceRaised];
      for (const surface of surfaces) {
        expect(contrastRatio(tokens.colorText, surface)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(tokens.colorTextMuted, surface)).toBeGreaterThanOrEqual(4.5);
      }
      expect(contrastRatio(tokens.colorDanger, tokens.colorBackground)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(tokens.colorDanger, tokens.colorSurface)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(tokens.colorSuccess, tokens.colorBackground)).toBeGreaterThanOrEqual(
        4.5,
      );
    });

    it(`${theme.name}: controls, focus ring and stars keep 3:1 against the table`, () => {
      const tokens = kitTokens(theme);
      expect(contrastRatio(tokens.colorFocus, tokens.colorBackground)).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(tokens.colorFocus, tokens.colorSurface)).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(tokens.colorBorder, tokens.colorBackground)).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(tokens.colorStarOn, tokens.colorSurface)).toBeGreaterThanOrEqual(3);
    });
  }

  it("keeps ink readable on the brass accent used by buttons, badges and chosen segments", () => {
    expect(contrastRatio(PALETTE.ink, PALETTE.brass)).toBeGreaterThanOrEqual(4.5);
    for (const theme of THEMES) {
      const tokens = kitTokens(theme);
      expect(contrastRatio(tokens.colorAccentText, tokens.colorAccent)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps every suit colour readable on its card face in all three face styles", () => {
    for (const style of Object.values(FACE_STYLES)) {
      for (const suit of style.suits) {
        expect(contrastRatio(suit, style.card), `${style.id} ${suit}`).toBeGreaterThanOrEqual(4.5);
        expect(
          contrastRatio(suit, style.shade),
          `${style.id} ${suit} on shade`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("keeps the four-colour suits distinguishable from one another", () => {
    const set = new Set(FACE_STYLES["four-colour"]?.suits);
    expect(set.size).toBe(4);
  });
});

describe("hit targets (44px minimum)", () => {
  const css = ["base", "screens", "game"]
    .map((name) => readFileSync(join(import.meta.dirname, "../src/styles", `${name}.css`), "utf8"))
    .join("\n");
  const ruleFor = (selector: string): string => {
    const start = css.indexOf(`\n${selector} {`);
    if (start < 0) throw new Error(`missing rule ${selector}`);
    return css.slice(start, css.indexOf("}", start));
  };
  const px = (rule: string, prop: string): number =>
    Number(new RegExp(`${prop}:\\s*(\\d+)px`).exec(rule)?.[1] ?? 0);

  it("sizes every interactive control at least 44px", () => {
    for (const selector of [
      ".control",
      ".seg-item",
      ".chip",
      ".link-btn",
      ".daily-card",
      ".cosmetic",
    ]) {
      expect(px(ruleFor(selector), "min-height"), selector).toBeGreaterThanOrEqual(44);
    }
    const icon = ruleFor(".icon-btn,\n.hud-back");
    expect(px(icon, "min-width")).toBeGreaterThanOrEqual(44);
    expect(px(icon, "min-height")).toBeGreaterThanOrEqual(44);
    expect(px(ruleFor(".control"), "min-width")).toBeGreaterThanOrEqual(44);
    expect(px(ruleFor(".field input"), "min-height")).toBeGreaterThanOrEqual(44);
  });
});
