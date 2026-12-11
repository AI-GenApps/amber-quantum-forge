import { describe, expect, it } from "vitest";
import {
  BOARD_THEMES,
  FREE_BOARD_THEMES,
  FREE_PIECE_SETS,
  PIECE_SETS,
} from "../src/board/cosmetics";
import {
  BOARD_PALETTES,
  CHECK_PAINT,
  MARK_PAINT,
  marksOf,
  PIECE_PAINTS,
  resolveBoardStyle,
} from "../src/board/themes";
import {
  APP_THEME_IDS,
  APP_THEMES,
  appThemeOf,
  DEFAULT_APP_THEME,
  effectiveAppTheme,
  isAppThemeId,
} from "../src/theme/appThemes";
import { blend, contrastRatio } from "../src/theme/contrast";
import { gameCss } from "../src/theme/styles";
import {
  applyGameTheme,
  darkTheme,
  gameTokensFor,
  highContrastTheme,
  themeFor,
} from "../src/theme/tokens";

describe("the app theme catalogue", () => {
  it("offers the four themes with Shatranj Royale first and as the default", () => {
    expect(APP_THEMES.map((theme) => theme.id)).toEqual([...APP_THEME_IDS]);
    expect(APP_THEMES.map((theme) => theme.name)).toEqual([
      "Shatranj Royale",
      "Tournament Hall",
      "Midnight Arena",
      "Paper Edition",
    ]);
    expect(DEFAULT_APP_THEME).toBe("shatranj");
    expect(appThemeOf("shatranj").tokens).toBe(darkTheme);
    expect(appThemeOf("nope").id).toBe("shatranj");
    expect(isAppThemeId("paper")).toBe(true);
    expect(isAppThemeId("nope")).toBe(false);
    expect(isAppThemeId(7)).toBe(false);
  });

  it("takes each theme's key colours from its design mockup", () => {
    const key = (id: string) => {
      const { tokens } = appThemeOf(id);
      return [
        tokens.colorBackground,
        tokens.colorSurface,
        tokens.colorText,
        tokens.colorAccent,
        tokens.colorAccentText,
      ];
    };
    expect(key("shatranj")).toEqual(["#17153A", "#221F52", "#F4EBDD", "#F2A93B", "#17153A"]);
    expect(key("tournament-hall")).toEqual(["#0F2A22", "#163A2F", "#F3EAD3", "#D9B56C", "#0F2A22"]);
    expect(key("midnight")).toEqual(["#0B0D12", "#161A23", "#E8ECF3", "#C6F24E", "#0B0D12"]);
    expect(key("paper")).toEqual(["#F4EFE4", "#FBF8F1", "#1C1A17", "#B3380A", "#FBF8F1"]);
    expect(appThemeOf("paper").scheme).toBe("light");
    expect(APP_THEMES.filter((theme) => theme.scheme === "dark").map((theme) => theme.id)).toEqual([
      "shatranj",
      "tournament-hall",
      "midnight",
    ]);
  });

  it("pairs every theme with a free board and a free piece set that exist", () => {
    expect(APP_THEMES.map((theme) => [theme.id, theme.board, theme.pieces] as const)).toEqual([
      ["shatranj", "shatranj", "royale"],
      ["tournament-hall", "tournament-hall", "tournament-hall"],
      ["midnight", "midnight-arena", "midnight-arena"],
      ["paper", "paper-edition", "paper-edition"],
    ]);
    for (const theme of APP_THEMES) {
      expect(FREE_BOARD_THEMES, theme.id).toContain(theme.board);
      expect(FREE_PIECE_SETS, theme.id).toContain(theme.pieces);
      expect(BOARD_THEMES.find((entry) => entry.id === theme.board)?.stars).toBe(0);
      expect(PIECE_SETS.find((entry) => entry.id === theme.pieces)?.stars).toBe(0);
      expect(BOARD_PALETTES.map((entry) => entry.id)).toContain(theme.board);
      expect(PIECE_PAINTS.map((entry) => entry.id)).toContain(theme.pieces);
      expect(resolveBoardStyle(theme.board, theme.pieces, false).palette.id).toBe(theme.board);
      expect(resolveBoardStyle(theme.board, theme.pieces, false).pieces.id).toBe(theme.pieces);
    }
  });

  it("keeps the star costs of the unlockable cosmetics", () => {
    expect(BOARD_THEMES.filter((theme) => theme.stars > 0).map((theme) => theme.stars)).toEqual([
      12, 36, 72,
    ]);
    expect(PIECE_SETS.filter((set) => set.stars > 0).map((set) => set.stars)).toEqual([24, 48, 96]);
  });

  it("uses the game board colours of each mockup", () => {
    const board = (id: string) => BOARD_PALETTES.find((entry) => entry.id === id);
    expect([board("tournament-hall")?.light, board("tournament-hall")?.dark]).toEqual([
      "#EBD9B4",
      "#B07D4F",
    ]);
    expect([board("midnight-arena")?.light, board("midnight-arena")?.dark]).toEqual([
      "#C9D2DE",
      "#56657D",
    ]);
    expect([board("paper-edition")?.light, board("paper-edition")?.dark]).toEqual([
      "#FBF8F1",
      "#CDBF9F",
    ]);
  });
});

describe("contrast in every app theme", () => {
  for (const theme of APP_THEMES) {
    it(`reads text 4.5:1 and graphics 3:1 in ${theme.name}`, () => {
      const t = theme.tokens;
      for (const ground of [t.colorBackground, t.colorSurface, t.colorSurfaceRaised]) {
        for (const key of ["colorText", "colorTextMuted", "colorDanger", "colorSuccess"] as const) {
          expect(contrastRatio(t[key], ground), `${key} on ${ground}`).toBeGreaterThanOrEqual(4.5);
        }
        for (const key of ["colorAccent", "colorFocus", "colorStarOn", "colorStarOff"] as const) {
          expect(contrastRatio(t[key], ground), `${key} on ${ground}`).toBeGreaterThanOrEqual(3);
        }
        expect(contrastRatio(theme.game.edge, ground), `edge on ${ground}`).toBeGreaterThanOrEqual(
          3,
        );
      }
      expect(contrastRatio(t.colorAccentText, t.colorAccent)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(theme.game.clockLow, t.colorAccent)).toBeGreaterThanOrEqual(4.5);
    });

    it(`keeps its own board and pieces readable in ${theme.name}`, () => {
      const board = BOARD_PALETTES.find((entry) => entry.id === theme.board);
      const set = PIECE_PAINTS.find((entry) => entry.id === theme.pieces);
      expect(board).toBeDefined();
      expect(set).toBeDefined();
      if (board === undefined || set === undefined) return;
      for (const side of ["white", "black"] as const) {
        for (const square of ["light", "dark"] as const) {
          const paint = set[side];
          const fill = blend(paint.fill, board[square], paint.opacity);
          expect(contrastRatio(fill, paint.stroke)).toBeGreaterThanOrEqual(3);
          const seen = Math.max(
            contrastRatio(fill, board[square]),
            contrastRatio(paint.stroke, board[square]),
          );
          expect(seen, `${side} on ${square}`).toBeGreaterThanOrEqual(3);
        }
      }
      expect(contrastRatio(set.white.fill, set.black.fill)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(board.coordOnLight, board.light)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(board.coordOnDark, board.dark)).toBeGreaterThanOrEqual(4.5);
      for (const square of [board.light, board.dark]) {
        for (const mark of [MARK_PAINT, CHECK_PAINT, marksOf(board)]) {
          const best = Math.max(contrastRatio(mark.core, square), contrastRatio(mark.halo, square));
          expect(best).toBeGreaterThanOrEqual(3);
        }
      }
    });
  }

  it("makes Paper a genuinely light theme with dark text on a light ground", () => {
    const { tokens } = appThemeOf("paper");
    const lightness = (hex: string) => contrastRatio(hex, "#000000");
    expect(lightness(tokens.colorBackground)).toBeGreaterThan(15);
    expect(lightness(tokens.colorSurface)).toBeGreaterThan(15);
    expect(lightness(tokens.colorText)).toBeLessThan(2);
  });
});

describe("theme-aware styles", () => {
  it("has no hard-coded Shatranj colour left outside a variable fallback", () => {
    expect(gameCss.match(/rgba\((?:23|6|242), (?:21|5|169), /g)).toBeNull();
    expect(gameCss).not.toMatch(/#7a1208(?!\))/);
  });
});

describe("applying an app theme", () => {
  it("sets the interface tokens, the art variables and the scheme on the root", () => {
    const root = document.createElement("div");
    const undo = applyGameTheme("paper", false, false, root);
    expect(root.style.getPropertyValue("--wg-color-background")).toBe("#F4EFE4");
    expect(root.style.getPropertyValue("--wg-color-accent")).toBe("#B3380A");
    expect(root.style.getPropertyValue("--ch-saffron")).toBe("#B3380A");
    expect(root.style.getPropertyValue("--ch-bd-top")).toBe("#FBF8F1");
    expect(root.style.colorScheme).toBe("light");
    expect(root.dataset.appTheme).toBe("paper");
    undo();
    expect(root.style.getPropertyValue("--wg-color-background")).toBe("");
    expect(root.style.getPropertyValue("--ch-bd-top")).toBe("");
    expect(root.dataset.appTheme).toBeUndefined();
  });

  it("leaves the painted backdrops alone for Shatranj", () => {
    const root = document.createElement("div");
    applyGameTheme("paper", false, false, root);
    applyGameTheme("shatranj", false, false, root);
    expect(root.style.getPropertyValue("--ch-bd-top")).toBe("");
    expect(root.style.getPropertyValue("--wg-color-background")).toBe("#17153A");
    expect(root.style.colorScheme).toBe("dark");
  });

  it("lets high contrast win over every app theme", () => {
    for (const theme of APP_THEMES) {
      expect(themeFor(theme.id, true)).toEqual(highContrastTheme);
      expect(effectiveAppTheme(theme.id, true).id).toBe("shatranj");
      expect(gameTokensFor(theme.id, true, false).edge).toBe("#FFFFFF");
      expect(gameTokensFor(theme.id, true, false).outline).toBe("4px");
    }
    const root = document.createElement("div");
    applyGameTheme("paper", true, false, root);
    expect(root.style.getPropertyValue("--wg-color-background")).toBe("#0C0A24");
    expect(root.style.colorScheme).toBe("dark");
    expect(root.dataset.appTheme).toBe("shatranj");
    expect(root.dataset.contrast).toBe("high");
  });

  it("zeroes the durations under reduced motion in every theme", () => {
    for (const theme of APP_THEMES) {
      expect(themeFor(theme.id, false, true).durationBase).toBe("0ms");
      expect(gameTokensFor(theme.id, false, true).durationMove).toBe("0ms");
      expect(themeFor(theme.id, false, false).durationBase).not.toBe("0ms");
    }
  });
});
