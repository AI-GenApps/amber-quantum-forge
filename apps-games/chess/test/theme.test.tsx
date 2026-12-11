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
import { FONT_BODY, FONT_DISPLAY, FONT_FACES, FONT_FAMILIES, FONT_MONO } from "../src/theme/fonts";
import { PALETTE } from "../src/theme/palette";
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
    expect(style.palette.id).toBe("shatranj");
    expect(style.pieces.id).toBe("royale");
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
        for (const key of ["colorAccent", "colorFocus", "colorStarOn", "colorStarOff"] as const) {
          expect(contrastRatio(theme[key], ground), `${key} on ${ground}`).toBeGreaterThanOrEqual(
            3,
          );
        }
      }
      expect(contrastRatio(theme.colorAccentText, theme.colorAccent)).toBeGreaterThanOrEqual(4.5);
    });
  }

  it("keeps control edges and the high contrast border at 3:1 on every ground", () => {
    for (const ground of [
      darkTheme.colorBackground,
      darkTheme.colorSurface,
      darkTheme.colorSurfaceRaised,
    ]) {
      expect(contrastRatio(PALETTE.edge, ground)).toBeGreaterThanOrEqual(3);
    }
    for (const ground of [
      highContrastTheme.colorBackground,
      highContrastTheme.colorSurface,
      highContrastTheme.colorSurfaceRaised,
    ]) {
      expect(contrastRatio(highContrastTheme.colorBorder, ground)).toBeGreaterThanOrEqual(3);
    }
  });

  it("reads text on its own backgrounds at 4.5:1 or better in the default theme", () => {
    const pairs: Array<[string, string]> = [
      [darkTheme.colorText, darkTheme.colorBackground],
      [darkTheme.colorText, darkTheme.colorSurface],
      [darkTheme.colorTextMuted, darkTheme.colorSurface],
      [darkTheme.colorAccentText, darkTheme.colorAccent],
      [PALETTE.indigo, PALETTE.saffron],
      [PALETTE.ivory, PALETTE.panelRaised],
      [PALETTE.saffron, PALETTE.indigo],
    ];
    for (const [text, ground] of pairs) {
      expect(contrastRatio(text, ground), `${text} on ${ground}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("matches the Shatranj Royale tokens chosen by the owner", () => {
    expect({
      ground: darkTheme.colorBackground,
      panel: darkTheme.colorSurface,
      border: darkTheme.colorBorder,
      accent: darkTheme.colorAccent,
      text: darkTheme.colorText,
      muted: darkTheme.colorTextMuted,
      boardLight: PALETTE.boardIvory,
      boardDark: PALETTE.jade,
      lastLight: PALETTE.lastLight,
      lastDark: PALETTE.lastDark,
      selection: PALETTE.selection,
    }).toEqual({
      ground: "#17153A",
      panel: "#221F52",
      border: "#3A357A",
      accent: "#F2A93B",
      text: "#F4EBDD",
      muted: "#B6B0D9",
      boardLight: "#EFE6D2",
      boardDark: "#3F7A68",
      lastLight: "#F3D58E",
      lastDark: "#B58F3A",
      selection: "#8E7BD6",
    });
  });

  it("snapshots the full default theme and game tokens", () => {
    expect(darkTheme).toMatchSnapshot();
    expect(gameTokensFor("shatranj", false, false)).toMatchSnapshot();
    expect(highContrastTheme).toMatchSnapshot();
  });

  it("makes the high contrast theme at least as contrasty as the default", () => {
    expect(
      contrastRatio(highContrastTheme.colorText, highContrastTheme.colorBackground),
    ).toBeGreaterThan(contrastRatio(darkTheme.colorText, darkTheme.colorBackground));
  });
});

describe("motion and hit area tokens", () => {
  it("zeroes every duration token under reduced motion", () => {
    const reduced = themeFor("shatranj", false, true);
    expect(reduced.durationFast).toBe("0ms");
    expect(reduced.durationBase).toBe("0ms");
    const tokens = gameTokensFor("shatranj", false, true);
    expect(tokens.durationMove).toBe("0ms");
    expect(tokens.durationSheet).toBe("0ms");
    expect(gameTokensFor("shatranj", false, false).durationMove).not.toBe("0ms");
  });

  it("applies and removes the tokens on the document root", () => {
    const undo = applyGameTheme("shatranj", true, true, document.documentElement);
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
    expect(gameTokensFor("shatranj", true, false).outline).toBe("4px");
    expect(gameTokensFor("shatranj", false, false).outline).toBe("2px");
  });
});

describe("font stacks", () => {
  it("lists only bundled families with generic fallbacks", () => {
    expect(FONT_DISPLAY).toBe('"Cinzel", serif');
    expect(FONT_BODY).toBe('"Inter", sans-serif');
    expect(FONT_MONO).toBe('"JetBrains Mono", monospace');
    expect(darkTheme.fontDisplay).toBe(FONT_DISPLAY);
    expect(darkTheme.fontBody).toBe(FONT_BODY);
    expect(FONT_FAMILIES).toEqual([
      "Cinzel",
      "Inter",
      "JetBrains Mono",
      "Fraunces",
      "Space Grotesk",
      "Newsreader",
      "IBM Plex Mono",
    ]);
    expect([...new Set(FONT_FACES.map((face) => face.family))]).toEqual(FONT_FAMILIES);
  });

  it("has no platform font fallback in the style rules", () => {
    expect(gameCss).not.toMatch(/system-ui|-apple-system|Roboto|Helvetica|Arial|Segoe/);
  });
});
