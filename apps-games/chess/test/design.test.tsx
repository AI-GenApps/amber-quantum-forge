import { BISHOP, KING, KNIGHT, PAWN, QUEEN, ROOK, START_FEN } from "@web-games/chess-core";
import { afterEach, describe, expect, it } from "vitest";
import {
  BOARD_THEMES,
  DEFAULT_BOARD_THEME,
  DEFAULT_PIECE_SET,
  PIECE_SETS,
} from "../src/board/cosmetics";
import { ROYALE_SHAPES } from "../src/board/pieces/royale";
import { BOARD_PALETTES, PIECE_PAINTS, resolveBoardStyle } from "../src/board/themes";
import { defaultSettings } from "../src/save/defaults";
import { gameCss } from "../src/theme/styles";
import { createTestEnv, type Mounted, mountApp, removeAnimate } from "./helpers/env";
import { gameFrom, resumeRoute, withGame } from "./helpers/games";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
});

const open = async (route: Parameters<typeof createTestEnv>[0] = {}) => {
  const test = await createTestEnv(route);
  mounted = await mountApp(test.env);
  return mounted.container;
};

describe("Shatranj defaults", () => {
  it("makes the Shatranj board and the Royale pieces the defaults", () => {
    expect(defaultSettings().boardTheme).toBe("shatranj");
    expect(defaultSettings().pieceSet).toBe("royale");
    expect(DEFAULT_BOARD_THEME).toBe("shatranj");
    expect(DEFAULT_PIECE_SET).toBe("royale");
    const style = resolveBoardStyle("shatranj", "royale", false);
    expect(style.palette.light).toBe("#EFE6D2");
    expect(style.palette.dark).toBe("#3F7A68");
    expect(style.palette.frameAlt).toBeDefined();
    expect(style.pieces.shapes).toBe("royale");
  });

  it("keeps the original boards and piece sets selectable", () => {
    for (const id of ["walnut-ivory", "felt-parchment", "slate-brass", "midnight-study"]) {
      expect(BOARD_THEMES.map((theme) => theme.id)).toContain(id);
      expect(resolveBoardStyle(id, "ivory-ebony", false).palette.id).toBe(id);
    }
    for (const id of ["ivory-ebony", "boxwood-rosewood", "brass-ink", "glass"]) {
      expect(PIECE_SETS.map((set) => set.id)).toContain(id);
      const style = resolveBoardStyle("walnut-ivory", id, false);
      expect(style.pieces.id).toBe(id);
      expect(style.pieces.shapes).toBeUndefined();
    }
    expect(BOARD_PALETTES.map((palette) => palette.id)).toHaveLength(BOARD_THEMES.length);
    expect(PIECE_PAINTS.map((paint) => paint.id)).toHaveLength(PIECE_SETS.length);
  });

  it("draws every royale piece in code with a body, an accent and a plinth", () => {
    for (const type of [PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING]) {
      const shape = ROYALE_SHAPES[type];
      expect(shape?.body.length, `type ${type}`).toBeGreaterThan(0);
      expect(shape?.accent?.length ?? 0, `accent ${type}`).toBeGreaterThan(0);
    }
  });

  it("styles legal moves as saffron rings on the Shatranj board", () => {
    const palette = resolveBoardStyle("shatranj", "royale", false).palette;
    expect(palette.marks).toMatchObject({ core: "#F2A93B", ring: true });
    expect(palette.selection).toBe("#8E7BD6");
    expect([palette.lastLight, palette.lastDark]).toEqual(["#F3D58E", "#B58F3A"]);
  });
});

describe("screens", () => {
  it("fills the viewport with the backdrop and constrains nothing to a half page", () => {
    expect(gameCss).toMatch(/\.ch-backdrop \{ position: fixed; inset: 0;/);
    expect(gameCss).toMatch(
      /\.ch-route \{ min-height: 100%; display: flex; flex-direction: column;/,
    );
    expect(gameCss).toMatch(/\.ch-screen \{[^}]*flex: 1 0 auto;/);
  });

  it("lays the game out in two columns from 900 pixels wide", () => {
    expect(gameCss).toContain("@media (min-width: 900px)");
    expect(gameCss).toMatch(/grid-template-areas: "bar bar" "board top"/);
  });

  it("shows two player panels with a room for the clock and no letter tiles", async () => {
    const root = await open({
      route: {
        name: "game",
        params: { mode: "ai", opponent: "ravi", side: "white", resume: false },
      },
    });
    const panels = root.querySelectorAll(".ch-panel");
    expect(panels).toHaveLength(2);
    expect(root.querySelectorAll("[data-clock-slot]")).toHaveLength(2);
    expect(root.querySelector('[data-panel="top"]')?.textContent).toContain("Ravi");
    expect(root.querySelector('[data-panel="bottom"]')?.textContent).toContain("You");
    expect(root.querySelector('[data-panel="bottom"]')?.getAttribute("data-active")).toBe("true");
    expect(root.querySelector(".ch-portrait-initial")).toBeNull();
    expect(root.querySelector('[data-art-shape="portrait"]')?.getAttribute("data-monogram")).toBe(
      "R",
    );
    expect(root.querySelector(".ch-board-frame[data-lattice='true']")).not.toBeNull();
  });

  it("keeps portraits and persona cards free of letter tiles on the setup screen", async () => {
    const root = await open({ route: { name: "setup", params: { mode: "ai" } } });
    expect(root.querySelectorAll('[data-art-shape="portrait"]')).toHaveLength(5);
    expect(root.querySelector(".ch-portrait-initial, .ch-portrait-fallback")).toBeNull();
  });

  it("has no hint button and a capitalised banner in pass and play", async () => {
    const game = gameFrom(START_FEN);
    const root = await open({ save: withGame(game), route: resumeRoute(game) });
    expect(root.querySelector('[data-tool="hint"]')).toBeNull();
    expect(root.querySelector(".ch-banner-text")?.textContent).toBe("White to move");
    expect(root.querySelector('[data-panel="bottom"]')?.textContent).toContain("Player 1");
  });

  it("stacks the daily puzzle card text instead of overlapping it", () => {
    expect(gameCss).toMatch(/\.ch-daily-btn \.wg-card \{ display: flex; flex-direction: column;/);
    expect(gameCss).toMatch(/\.ch-streak-line[^{]*\{ display: flex;/);
  });
});
