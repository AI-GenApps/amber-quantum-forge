import { describe, expect, it } from "vitest";
import {
  BOARD_PALETTES,
  CHECK_PAINT,
  HIGH_CONTRAST_BOARD,
  HIGH_CONTRAST_PIECES,
  MARK_PAINT,
  PIECE_PAINTS,
  resolveBoardStyle,
} from "../src/board/themes";
import { blend, contrastRatio } from "../src/theme/contrast";
import { FONT_BODY, FONT_DISPLAY, FONT_FACES, FONT_FAMILIES } from "../src/theme/fonts";
import { gameCss, HIT_SELECTOR } from "../src/theme/styles";
import {
  applyGameTheme,
  darkTheme,
  gameTokensFor,
  HIT_PX,
  highContrastTheme,
  themeFor,
} from "../src/theme/tokens";

const boards = [...BOARD_PALETTES, HIGH_CONTRAST_BOARD];
const sets = [...PIECE_PAINTS, HIGH_CONTRAST_PIECES];

describe("piece and board contrast", () => {
  for (const board of boards) {
    for (const set of sets) {
      it(`keeps ${set.id} pieces visible on ${board.id}`, () => {
        for (const side of ["white", "black"] as const) {
          for (const square of ["light", "dark"] as const) {
            const paint = set[side];
            const ground = board[square];
            const fill = blend(paint.fill, ground, paint.opacity);
            const visible = Math.max(
              contrastRatio(fill, ground),
              contrastRatio(paint.stroke, ground),
            );
            expect(visible, `${side} on ${square}`).toBeGreaterThanOrEqual(3);
            expect(contrastRatio(fill, paint.stroke), `${side} outline`).toBeGreaterThanOrEqual(3);
          }
        }
      });
    }

    it(`keeps coordinates and marks readable on ${board.id}`, () => {
      expect(contrastRatio(board.coordOnLight, board.light)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(board.coordOnDark, board.dark)).toBeGreaterThanOrEqual(4.5);
      for (const square of [board.light, board.dark]) {
        for (const mark of [MARK_PAINT, CHECK_PAINT]) {
          const best = Math.max(contrastRatio(mark.core, square), contrastRatio(mark.halo, square));
          expect(best).toBeGreaterThanOrEqual(3);
        }
      }
    });
  }

  it("keeps the two sides of every set clearly different", () => {
    for (const set of sets) {
      expect(contrastRatio(set.white.fill, set.black.fill)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("falls back to the default style for unknown ids", () => {
    const style = resolveBoardStyle("nope", "nope", false);
    expect(style.palette.id).toBe("walnut-ivory");
    expect(style.pieces.id).toBe("ivory-ebony");
    expect(resolveBoardStyle("walnut-ivory", "glass", true).highContrast).toBe(true);
  });
});

describe("interface token contrast", () => {
  for (const [name, theme] of [
    ["default", darkTheme],
    ["high contrast", highContrastTheme],
  ] as const) {
    it(`passes text, status and control contrast in the ${name} theme`, () => {
      const grounds = [theme.colorBackground, theme.colorSurface, theme.colorSurfaceRaised];
      for (const ground of grounds) {
        for (const key of ["colorText", "colorTextMuted", "colorDanger", "colorSuccess"] as const) {
          expect(contrastRatio(theme[key], ground), `${key} on ${ground}`).toBeGreaterThanOrEqual(
            4.5,
          );
        }
        for (const key of [
          "colorAccent",
          "colorBorder",
          "colorFocus",
          "colorStarOn",
          "colorStarOff",
        ] as const) {
          expect(contrastRatio(theme[key], ground), `${key} on ${ground}`).toBeGreaterThanOrEqual(
            3,
          );
        }
      }
      expect(contrastRatio(theme.colorAccentText, theme.colorAccent)).toBeGreaterThanOrEqual(4.5);
    });
  }

  it("makes the high contrast theme at least as contrasty as the default", () => {
    expect(
      contrastRatio(highContrastTheme.colorText, highContrastTheme.colorBackground),
    ).toBeGreaterThan(contrastRatio(darkTheme.colorText, darkTheme.colorBackground));
  });
});

describe("motion and hit area tokens", () => {
  it("zeroes every duration token under reduced motion", () => {
    const reduced = themeFor(false, true);
    expect(reduced.durationFast).toBe("0ms");
    expect(reduced.durationBase).toBe("0ms");
    const tokens = gameTokensFor(false, true);
    expect(tokens.durationMove).toBe("0ms");
    expect(tokens.durationSheet).toBe("0ms");
    expect(gameTokensFor(false, false).durationMove).not.toBe("0ms");
  });

  it("applies and removes the tokens on the document root", () => {
    const undo = applyGameTheme(true, true, document.documentElement);
    const style = document.documentElement.style;
    expect(style.getPropertyValue("--ch-hit")).toBe(`${HIT_PX}px`);
    expect(style.getPropertyValue("--ch-duration-move")).toBe("0ms");
    expect(document.documentElement.dataset.contrast).toBe("high");
    expect(document.documentElement.dataset.reducedMotion).toBe("true");
    undo();
    expect(style.getPropertyValue("--ch-hit")).toBe("");
  });

  it("uses a 44 pixel minimum target", () => {
    expect(HIT_PX).toBeGreaterThanOrEqual(44);
    expect(gameCss).toContain(
      `${HIT_SELECTOR} { min-height: var(--ch-hit); min-width: var(--ch-hit); }`,
    );
  });

  it("uses thicker outlines in high contrast", () => {
    expect(gameTokensFor(true, false).outline).toBe("4px");
    expect(gameTokensFor(false, false).outline).toBe("2px");
  });
});

describe("font stacks", () => {
  it("lists only bundled families with generic fallbacks", () => {
    expect(FONT_DISPLAY).toBe('"Fraunces", serif');
    expect(FONT_BODY).toBe('"Inter", sans-serif');
    expect(darkTheme.fontDisplay).toBe(FONT_DISPLAY);
    expect(darkTheme.fontBody).toBe(FONT_BODY);
    expect(FONT_FAMILIES).toEqual(["Fraunces", "Inter"]);
    expect(FONT_FACES.map((face) => face.family)).toEqual(FONT_FAMILIES);
  });

  it("has no platform font fallback in the style rules", () => {
    expect(gameCss).not.toMatch(/system-ui|-apple-system|Roboto|Helvetica|Arial|Segoe/);
  });
});
