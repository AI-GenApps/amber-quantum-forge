import { START_FEN } from "@web-games/chess-core";
import { afterEach, describe, expect, it } from "vitest";
import { BOARD_THEMES, PIECE_SETS } from "../src/board/cosmetics";
import { pieceAt, pieceCount, tapMove } from "./helpers/board";
import { createTestEnv, flush, type Mounted, mountApp, removeAnimate } from "./helpers/env";
import { gameFrom, resumeRoute, withGame } from "./helpers/games";
import { clickTool } from "./helpers/play";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
});

const openBoard = async (
  settings: Record<string, string | boolean> = {},
  fen: string = START_FEN,
) => {
  const game = gameFrom(fen);
  const test = await createTestEnv({
    save: (base) => ({ ...withGame(game)(base), settings: { ...base.settings, ...settings } }),
    route: resumeRoute(game),
  });
  mounted = await mountApp(test.env);
  await flush();
  return { test, root: mounted.container };
};

describe("starting position rendering", () => {
  for (const theme of BOARD_THEMES) {
    for (const set of PIECE_SETS) {
      it(`shows 32 pieces on 64 squares for ${theme.id} with ${set.id}`, async () => {
        const { root } = await openBoard({ boardTheme: theme.id, pieceSet: set.id });
        expect(root.querySelectorAll("[data-square]")).toHaveLength(64);
        expect(pieceCount(root)).toBe(32);
        expect(root.querySelectorAll("[data-piece^='w']")).toHaveLength(16);
        expect(root.querySelectorAll("[data-piece^='b']")).toHaveLength(16);
        expect(pieceAt(root, "e1")).toBe("wk");
        expect(pieceAt(root, "d8")).toBe("bq");
        expect(root.querySelectorAll("[data-square][data-light='true']")).toHaveLength(32);
      });
    }
  }

  it("shows 32 pieces in high contrast", async () => {
    const { root } = await openBoard({ highContrast: true });
    expect(root.querySelectorAll("[data-square]")).toHaveLength(64);
    expect(pieceCount(root)).toBe(32);
  });

  it("puts a dark square in the top left and a light square at a1's right", async () => {
    const { root } = await openBoard();
    expect(root.querySelector('[data-square="a1"]')?.getAttribute("data-light")).toBe("false");
    expect(root.querySelector('[data-square="h1"]')?.getAttribute("data-light")).toBe("true");
  });

  it("gives every square an accessible name", async () => {
    const { root } = await openBoard();
    const names = Array.from(root.querySelectorAll("[data-square]")).map(
      (cell) => cell.getAttribute("aria-label") ?? "",
    );
    expect(names.every((name) => name.length > 0)).toBe(true);
    expect(root.querySelector('[data-square="e2"]')?.getAttribute("aria-label")).toBe(
      "e2, white pawn",
    );
    expect(root.querySelector('[data-square="e4"]')?.getAttribute("aria-label")).toBe("e4, empty");
  });
});

describe("flip and coordinates", () => {
  const origin = (root: ParentNode, square: string): string =>
    root.querySelector(`[data-square="${square}"]`)?.getAttribute("transform") ?? "";

  it("reverses the squares when flipped", async () => {
    const { root } = await openBoard();
    expect(origin(root, "a1")).toBe("translate(0 700)");
    expect(origin(root, "h8")).toBe("translate(700 0)");
    await clickTool(root, "flip");
    expect(origin(root, "a1")).toBe("translate(700 0)");
    expect(origin(root, "h8")).toBe("translate(0 700)");
    expect(root.querySelectorAll("[data-piece-square]")).toHaveLength(32);
    await clickTool(root, "flip");
    expect(origin(root, "a1")).toBe("translate(0 700)");
  });

  it("shows sixteen coordinate labels and hides them when turned off", async () => {
    const shown = await openBoard();
    expect(shown.root.querySelectorAll("[data-coord]")).toHaveLength(16);
    const files = Array.from(shown.root.querySelectorAll('[data-coord="file"]')).map(
      (el) => el.textContent,
    );
    expect(files.join("")).toBe("abcdefgh");
    mounted?.unmount();
    const hidden = await openBoard({ showCoordinates: false });
    expect(hidden.root.querySelectorAll("[data-coord]")).toHaveLength(0);
  });

  it("moves the rank labels with a flip", async () => {
    const { root } = await openBoard();
    await clickTool(root, "flip");
    const ranks = Array.from(root.querySelectorAll('[data-coord="rank"]')).map(
      (el) => el.textContent,
    );
    expect(ranks.sort().join("")).toBe("12345678");
    expect(root.querySelector('[data-square="h8"] [data-coord="file"]')).not.toBeNull();
  });
});

describe("marks", () => {
  it("marks the squares of the last move", async () => {
    const { root } = await openBoard();
    expect(root.querySelector("[data-last-move]")).toBeNull();
    await tapMove(root, "e2", "e4");
    expect(root.querySelectorAll("[data-last-move]")).toHaveLength(2);
  });
});
