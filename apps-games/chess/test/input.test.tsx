import { createGame, parseSquare, START_FEN, squareName } from "@web-games/chess-core";
import { afterEach, describe, expect, it } from "vitest";
import type { GameInProgress } from "../src/save/types";
import {
  drag,
  focusedSquare,
  keyMove,
  keyPress,
  keyTo,
  legalDots,
  pieceAt,
  pieceCount,
  tap,
  tapMove,
} from "./helpers/board";
import {
  byText,
  click,
  createTestEnv,
  flush,
  type Mounted,
  mountApp,
  pressKey,
  removeAnimate,
} from "./helpers/env";
import { gameFrom, resumeRoute, withGame } from "./helpers/games";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
});

const openFen = async (
  fen: string,
  moves: string[] = [],
  overrides: Partial<GameInProgress> = {},
) => {
  const game = gameFrom(fen, { moves, ...overrides });
  const test = await createTestEnv({
    save: withGame(game),
    route: resumeRoute(game),
  });
  mounted = await mountApp(test.env);
  await flush();
  return { test, root: mounted.container };
};

const openStart = () => openFen(START_FEN);

describe("tap and drag", () => {
  it("plays a tap-tap move", async () => {
    const { root } = await openStart();
    expect(pieceCount(root)).toBe(32);
    await tapMove(root, "e2", "e4");
    expect(pieceAt(root, "e4")).toBe("wp");
    expect(pieceAt(root, "e2")).toBeNull();
  });

  it("plays a drag move", async () => {
    const { root } = await openStart();
    await drag(root, "g1", "f3");
    expect(pieceAt(root, "f3")).toBe("wn");
    expect(pieceAt(root, "g1")).toBeNull();
  });

  it("returns the piece after an illegal drop", async () => {
    const { root, test } = await openStart();
    await drag(root, "e2", "e5");
    expect(pieceAt(root, "e2")).toBe("wp");
    expect(pieceAt(root, "e5")).toBeNull();
    expect(test.events).toContain("illegal");
    expect(root.querySelectorAll("[data-ghost]").length).toBe(0);
  });

  it("ignores a tap on the wrong side's piece", async () => {
    const { root } = await openStart();
    await tap(root, "e7");
    expect(legalDots(root)).toEqual([]);
  });

  it("changes the selection when another own piece is tapped", async () => {
    const { root } = await openStart();
    await tap(root, "e2");
    expect(legalDots(root)).toEqual(["e3", "e4"]);
    await tap(root, "g1");
    expect(legalDots(root)).toEqual(["f3", "h3"]);
    await tap(root, "g1");
    expect(legalDots(root)).toEqual([]);
  });
});

describe("legal move dots", () => {
  it("match the legal moves of the game for every white piece", async () => {
    const { root } = await openStart();
    const game = createGame(START_FEN);
    const legal = game.legalMoves();
    const froms = new Set(legal.map((move) => move.from));
    for (const from of froms) {
      const expected = legal
        .filter((move) => move.from === from)
        .map((move) => squareName(move.to))
        .sort();
      await tap(root, squareName(from));
      expect(legalDots(root)).toEqual(expected);
      await tap(root, squareName(from));
    }
  });

  it("shows capture rings on capturable squares and the setting hides them", async () => {
    const fen = "4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1";
    const { root } = await openFen(fen);
    await tap(root, "e4");
    expect(root.querySelectorAll('[data-legal-dot="capture"]').length).toBe(1);
    expect(root.querySelectorAll('[data-legal-dot="move"]').length).toBe(1);
  });

  it("hides dots when the setting is off", async () => {
    const game = gameFrom(START_FEN);
    const test = await createTestEnv({
      save: (base) => ({ ...base, game, settings: { ...base.settings, showLegalMoves: false } }),
      route: resumeRoute(game),
    });
    mounted = await mountApp(test.env);
    await tap(mounted.container, "e2");
    expect(legalDots(mounted.container)).toEqual([]);
  });
});

describe("special moves", () => {
  it("opens the promotion picker and promotes", async () => {
    const { root } = await openFen("7k/P7/8/8/8/8/8/K7 w - - 0 1");
    await tapMove(root, "a7", "a8");
    const sheet = document.querySelector(".wg-sheet");
    expect(sheet).not.toBeNull();
    const labels = Array.from(document.querySelectorAll(".ch-promo-btn")).map(
      (el) => el.getAttribute("aria-label") ?? "",
    );
    expect(labels).toHaveLength(4);
    expect(labels.join(" ")).toMatch(/queen/);
    expect(labels.join(" ")).toMatch(/rook/);
    expect(labels.join(" ")).toMatch(/bishop/);
    expect(labels.join(" ")).toMatch(/knight/);
    await click(byText(document, ".ch-promo-btn", "knight"));
    expect(pieceAt(root, "a8")).toBe("wn");
  });

  it("promotes to a queen straight away with auto queen on", async () => {
    const game = gameFrom("7k/P7/8/8/8/8/8/K7 w - - 0 1");
    const test = await createTestEnv({
      save: (base) => ({ ...base, game, settings: { ...base.settings, autoQueen: true } }),
      route: resumeRoute(game),
    });
    mounted = await mountApp(test.env);
    await tapMove(mounted.container, "a7", "a8");
    expect(document.querySelector(".ch-promo")).toBeNull();
    expect(pieceAt(mounted.container, "a8")).toBe("wq");
  });

  it("castles by moving the king two squares", async () => {
    const { root } = await openFen("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1");
    await tapMove(root, "e1", "g1");
    expect(pieceAt(root, "g1")).toBe("wk");
    expect(pieceAt(root, "f1")).toBe("wr");
    expect(pieceAt(root, "h1")).toBeNull();
  });

  it("castles queenside by tapping the rook", async () => {
    const { root } = await openFen("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1");
    await tapMove(root, "e1", "a1");
    expect(pieceAt(root, "c1")).toBe("wk");
    expect(pieceAt(root, "d1")).toBe("wr");
  });

  it("removes the right pawn on en passant", async () => {
    const { root } = await openFen("4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1");
    expect(pieceAt(root, "d5")).toBe("bp");
    await tapMove(root, "e5", "d6");
    expect(pieceAt(root, "d6")).toBe("wp");
    expect(pieceAt(root, "d5")).toBeNull();
    expect(pieceAt(root, "e5")).toBeNull();
  });

  it("draws the check ring on the king in check", async () => {
    const { root } = await openFen("4k3/8/8/8/8/8/R7/4K3 w - - 0 1");
    expect(root.querySelector("[data-check]")).toBeNull();
    await tapMove(root, "a2", "a8");
    const ring = root.querySelector("[data-check]");
    expect(ring).not.toBeNull();
    expect(ring?.closest("[data-mark-square]")?.getAttribute("data-mark-square")).toBe("e8");
  });
});

describe("keyboard play", () => {
  it("moves focus with arrows and plays with Enter", async () => {
    const { root } = await openStart();
    expect(focusedSquare(root)).toBe("e2");
    await keyPress(root, "ArrowUp");
    expect(focusedSquare(root)).toBe("e3");
    await keyPress(root, "ArrowDown");
    await keyPress(root, "Enter");
    expect(legalDots(root)).toEqual(["e3", "e4"]);
    await keyPress(root, "Escape");
    expect(legalDots(root)).toEqual([]);
    expect(document.querySelector(".wg-sheet")).toBeNull();
  });

  it("completes a whole game with the keyboard", async () => {
    // Face to face keeps the board still, so the same squares stay in the same place.
    const { root } = await openFen(START_FEN, [], { faceToFace: true, flipAfterTurn: false });
    await keyMove(root, "f2", "f3");
    await keyMove(root, "e7", "e5");
    await keyMove(root, "g2", "g4");
    await keyMove(root, "d8", "h4");
    expect(pieceAt(root, "h4")).toBe("bq");
    expect(document.querySelector(".wg-sheet")).not.toBeNull();
    expect(document.body.textContent).toMatch(/Black wins/);
  });

  it("supports the U, F and Escape shortcuts and has no hint in pass and play", async () => {
    const { root } = await openStart();
    await tapMove(root, "e2", "e4");
    await pressKey(document, "u");
    expect(pieceAt(root, "e2")).toBe("wp");
    expect(root.querySelector('[data-board][data-flipped="false"]')).not.toBeNull();
    await pressKey(document, "f");
    expect(root.querySelector('[data-board][data-flipped="true"]')).not.toBeNull();
    await pressKey(document, "h");
    expect(root.querySelector("[data-hint-arrow], [data-hint-square]")).toBeNull();
    expect(root.querySelector('[data-tool="hint"]')).toBeNull();
    await pressKey(document, "Escape");
    expect(document.querySelector(".wg-sheet")).not.toBeNull();
  });

  it("can reach every square with arrow keys", async () => {
    const { root } = await openStart();
    for (const target of ["a1", "h8", "a8", "h1", "d4"]) {
      await keyTo(root, target);
      expect(focusedSquare(root)).toBe(target);
    }
    expect(parseSquare("d4")).toBeGreaterThanOrEqual(0);
  });
});
