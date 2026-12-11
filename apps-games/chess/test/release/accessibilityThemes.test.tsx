import { START_FEN } from "@web-games/chess-core";
import { afterEach, describe, expect, it } from "vitest";
import {
  BOARD_PALETTES,
  CHECK_PAINT,
  HIGH_CONTRAST_BOARD,
  HIGH_CONTRAST_PIECES,
  MARK_PAINT,
  marksOf,
  PIECE_PAINTS,
} from "../../src/board/themes";
import { blend, contrastRatio } from "../../src/theme/contrast";
import { PALETTE } from "../../src/theme/palette";
import { gameCss } from "../../src/theme/styles";
import { darkTheme, highContrastTheme, themeFor } from "../../src/theme/tokens";
import { tapMove } from "../helpers/board";
import { createTestEnv, type Mounted, mountApp, removeAnimate } from "../helpers/env";
import { gameFrom, resumeRoute, withGame } from "../helpers/games";
import { sweep } from "./a11yKit";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
});

describe("contrast in every theme", () => {
  const boards = [...BOARD_PALETTES, HIGH_CONTRAST_BOARD];
  const sets = [...PIECE_PAINTS, HIGH_CONTRAST_PIECES];

  it("keeps all nine board themes and all nine piece sets readable together", () => {
    expect(BOARD_PALETTES).toHaveLength(9);
    expect(PIECE_PAINTS).toHaveLength(9);
    const failures: string[] = [];
    for (const board of boards) {
      for (const set of sets) {
        for (const side of ["white", "black"] as const) {
          for (const square of ["light", "dark"] as const) {
            const paint = set[side];
            const ground = board[square];
            const fill = blend(paint.fill, ground, paint.opacity);
            const visible = Math.max(
              contrastRatio(fill, ground),
              contrastRatio(paint.stroke, ground),
            );
            if (visible < 3 || contrastRatio(fill, paint.stroke) < 3) {
              failures.push(`${set.id} ${side} on ${board.id} ${square}`);
            }
          }
        }
      }
      if (contrastRatio(board.coordOnLight, board.light) < 4.5) failures.push(`${board.id} coord`);
      if (contrastRatio(board.coordOnDark, board.dark) < 4.5) failures.push(`${board.id} coord`);
      for (const square of [board.light, board.dark]) {
        for (const mark of [MARK_PAINT, CHECK_PAINT, marksOf(board)]) {
          const best = Math.max(contrastRatio(mark.core, square), contrastRatio(mark.halo, square));
          if (best < 3) failures.push(`${board.id} mark`);
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it("keeps text 4.5:1 and graphics 3:1 in the default, high contrast and reduced themes", () => {
    for (const theme of [
      darkTheme,
      highContrastTheme,
      themeFor("shatranj", true, true),
      themeFor("shatranj", false, true),
    ]) {
      for (const ground of [theme.colorBackground, theme.colorSurface, theme.colorSurfaceRaised]) {
        for (const key of ["colorText", "colorTextMuted", "colorDanger", "colorSuccess"] as const) {
          expect(contrastRatio(theme[key], ground), `${key} on ${ground}`).toBeGreaterThanOrEqual(
            4.5,
          );
        }
        // The Shatranj border (#3A357A) is a decorative hairline; control edges use PALETTE.edge.
        const graphics = ["colorAccent", "colorFocus", "colorStarOn"] as const;
        for (const key of graphics) {
          expect(contrastRatio(theme[key], ground), `${key} on ${ground}`).toBeGreaterThanOrEqual(
            3,
          );
        }
        if (theme.colorBorder !== darkTheme.colorBorder) {
          expect(contrastRatio(theme.colorBorder, ground)).toBeGreaterThanOrEqual(3);
        }
        const edge = theme.colorBorder === darkTheme.colorBorder ? PALETTE.edge : theme.colorBorder;
        expect(contrastRatio(edge, ground), `edge on ${ground}`).toBeGreaterThanOrEqual(3);
      }
      expect(contrastRatio(theme.colorAccentText, theme.colorAccent)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("reduced motion across the app", () => {
  it("sets the document flag on every screen and zeroes the motion tokens", async () => {
    await sweep("reduced-motion", () => {
      expect(document.documentElement.dataset.reducedMotion).toBe("true");
      expect(document.documentElement.style.getPropertyValue("--ch-duration-move")).toBe("0ms");
      expect(document.documentElement.style.getPropertyValue("--wg-duration-base")).toBe("0ms");
    });
    expect(gameCss).toContain(':root[data-reduced-motion="true"] *');
    expect(gameCss).toContain("prefers-reduced-motion: reduce");
  }, 120000);

  it("starts no animation when a move is played with reduced motion on", async () => {
    const game = gameFrom(START_FEN);
    const test = await createTestEnv({
      save: (base) => ({
        ...withGame(game)(base),
        settings: { ...base.settings, reducedMotion: true },
      }),
      route: resumeRoute(game),
    });
    mounted = await mountApp(test.env);
    test.animate.mockClear();
    await tapMove(mounted.container, "e2", "e4");
    expect(test.animate).not.toHaveBeenCalled();
  });
});
