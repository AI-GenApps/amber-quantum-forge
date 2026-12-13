import { START_FEN } from "@web-games/chess-core";
import { afterEach, describe, expect, it } from "vitest";
import { validateSave } from "../../src/save/schema";
import type { GameInProgress } from "../../src/save/types";
import { tapMove } from "../helpers/board";
import { click, createTestEnv, flush, type Mounted, mountApp, removeAnimate } from "../helpers/env";
import { gameFrom, resumeRoute, withGame } from "../helpers/games";
import { clickSheetButton, savedGame } from "../helpers/play";
import { reopenSaved } from "./kit";

let mounted: Mounted | null = null;

afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
});

const FACE = { faceToFace: true, flipAfterTurn: false } as const;
const SIDE = { faceToFace: false, flipAfterTurn: true } as const;

const open = async (overrides: Partial<GameInProgress>, fen = START_FEN) => {
  const game = gameFrom(fen, overrides);
  const test = await createTestEnv({ save: withGame(game), route: resumeRoute(game) });
  mounted = await mountApp(test.env);
  return { test, root: mounted.container };
};

const bar = (root: ParentNode, position: "top" | "bottom"): HTMLElement | null =>
  root.querySelector(`[data-bar="${position}"]`);
const tool = (root: ParentNode, position: "top" | "bottom", name: string): Element | null =>
  root.querySelector(`[data-bar="${position}"] [data-tool="${name}"]`);
const answer = (root: ParentNode, position: "top" | "bottom", name: string): Element | null =>
  root.querySelector(`[data-bar="${position}"] [data-draw-answer="${name}"]`);

describe("piece rotation", () => {
  it("turns every Black piece around face to face and leaves White upright", async () => {
    const { root } = await open(FACE);
    const black = Array.from(root.querySelectorAll('[data-piece^="b"]'));
    const white = Array.from(root.querySelectorAll('[data-piece^="w"]'));
    expect(black).toHaveLength(16);
    expect(white).toHaveLength(16);
    for (const piece of black) {
      expect(piece.getAttribute("data-rotated")).toBe("true");
      expect(piece.classList.contains("ch-piece--rotated")).toBe(true);
      expect(piece.getAttribute("transform")).toContain("rotate(180 50 50)");
    }
    for (const piece of white) {
      expect(piece.getAttribute("data-rotated")).toBe("false");
      expect(piece.getAttribute("transform")).not.toContain("rotate");
    }
  });

  it("rotates nothing when the board turns instead", async () => {
    const { root } = await open(SIDE);
    expect(root.querySelector(".ch-piece--rotated")).toBeNull();
    expect(root.querySelector('[data-rotated="true"]')).toBeNull();
  });

  it("keeps the rotation after a move and on a captured piece fading out", async () => {
    const { root } = await open(FACE);
    await tapMove(root, "e2", "e4");
    await tapMove(root, "d7", "d5");
    await tapMove(root, "e4", "d5");
    expect(root.querySelectorAll('[data-piece^="b"][data-rotated="true"]')).toHaveLength(15);
    expect(root.querySelector('[data-piece="wp"][data-rotated="true"]')).toBeNull();
    const ghost = root.querySelector("[data-ghost-square] [data-ghost]");
    if (ghost !== null) expect(ghost.getAttribute("data-rotated")).toBe("true");
  });

  it("turns the Black promotion picker around, and not White's", async () => {
    const lone = "8/P7/6k1/8/8/8/p7/4K3 w - - 0 1";
    const { root } = await open(FACE, lone);
    await tapMove(root, "a7", "a8");
    expect(document.querySelector(".wg-sheet.ch-sheet-rotated")).toBeNull();
    expect(document.querySelectorAll("[data-promotion]")).toHaveLength(4);
    await click(document.querySelector("[data-promotion]"));
    await flush();
    await tapMove(root, "a2", "a1");
    expect(document.querySelector(".wg-sheet.ch-sheet-rotated")).not.toBeNull();
    expect(document.querySelectorAll("[data-promotion]")).toHaveLength(4);
  });
});

describe("the two action bars", () => {
  it("shows one bar under each player, the top one turned, with no flip button", async () => {
    const { root } = await open(FACE);
    expect(root.querySelectorAll("[data-bar]")).toHaveLength(2);
    expect(bar(root, "top")?.getAttribute("data-rotated")).toBe("true");
    expect(bar(root, "bottom")?.getAttribute("data-rotated")).toBe("false");
    expect(bar(root, "top")?.getAttribute("data-bar-side")).toBe("black");
    expect(bar(root, "bottom")?.getAttribute("data-bar-side")).toBe("white");
    for (const position of ["top", "bottom"] as const) {
      expect(
        Array.from(bar(root, position)?.querySelectorAll("[data-tool]") ?? [], (el) =>
          el.getAttribute("data-tool"),
        ),
      ).toEqual(["undo", "pause", "draw", "resign"]);
    }
    expect(root.querySelector('[data-tool="flip"]')).toBeNull();
    expect(
      root.querySelector('[role="toolbar"][data-bar="top"]')?.getAttribute("aria-label"),
    ).toContain("Player 2");
    // The bars sit right next to the name tags: top bar, top tag, board, bottom tag, bottom bar.
    const order = Array.from(
      root.querySelectorAll("[data-bar], [data-panel], [data-board], [data-banner]"),
      (el) => el.getAttribute("data-bar") ?? el.getAttribute("data-panel") ?? "board",
    );
    expect(order.slice(0, 5)).toEqual(["top", "top", "board", "bottom", "bottom"]);
  });

  it("keeps the single shared bar at the bottom when the board turns", async () => {
    const { root } = await open(SIDE);
    expect(root.querySelector("[data-bar]")).toBeNull();
    const toolbars = root.querySelectorAll('[role="toolbar"]');
    expect(toolbars).toHaveLength(1);
    expect(
      Array.from(root.querySelectorAll('[role="toolbar"] [data-tool]'), (el) =>
        el.getAttribute("data-tool"),
      ),
    ).toEqual(["undo", "pause", "flip", "draw", "resign"]);
  });

  it("resigns the player whose bar was used, whoever is to move", async () => {
    const { test, root } = await open(FACE);
    // White is to move, yet Black resigns from the top bar.
    await click(tool(root, "top", "resign"));
    expect(document.querySelector(".wg-sheet.ch-sheet-rotated")).not.toBeNull();
    await clickSheetButton("Resign");
    expect(savedGame(test)).toBeNull();
    expect(test.env.services.state.save.get().history[0]?.result).toBe("1-0");
    expect(document.body.textContent).toMatch(/White wins/);
  });

  it("turns the confirm dialog to White only for the top bar", async () => {
    const { root } = await open(FACE);
    await click(tool(root, "bottom", "resign"));
    expect(document.querySelector(".wg-sheet")).not.toBeNull();
    expect(document.querySelector(".wg-sheet.ch-sheet-rotated")).toBeNull();
    await clickSheetButton("Cancel");
    expect(document.querySelector(".wg-sheet")).toBeNull();
  });

  it("lets White resign from the bottom bar while Black is to move", async () => {
    const { test, root } = await open(FACE);
    await tapMove(root, "e2", "e4");
    await click(tool(root, "bottom", "resign"));
    await clickSheetButton("Resign");
    expect(test.env.services.state.save.get().history[0]?.result).toBe("0-1");
  });

  it("offers a draw on one bar and answers it on the other", async () => {
    const { test, root } = await open(FACE);
    await click(tool(root, "top", "draw"));
    expect(bar(root, "top")?.getAttribute("data-draw")).toBe("sent");
    expect(bar(root, "bottom")?.getAttribute("data-draw")).toBe("incoming");
    expect(bar(root, "bottom")?.getAttribute("data-rotated")).toBe("false");
    expect(
      root.querySelector('[data-bar="bottom"] [data-draw-prompt="incoming"]')?.textContent,
    ).toContain("Player 2");
    expect(answer(root, "top", "accept")).toBeNull();
    expect(savedGame(test)).not.toBeNull();
    await click(answer(root, "bottom", "accept"));
    expect(savedGame(test)).toBeNull();
    expect(test.env.services.state.save.get().history[0]?.result).toBe("1/2-1/2");
  });

  it("restores both bars when the draw is declined or withdrawn", async () => {
    const { test, root } = await open(FACE);
    await click(tool(root, "bottom", "draw"));
    expect(bar(root, "top")?.getAttribute("data-draw")).toBe("incoming");
    await click(answer(root, "top", "decline"));
    expect(bar(root, "top")?.getAttribute("data-draw")).toBe("none");
    expect(bar(root, "bottom")?.getAttribute("data-draw")).toBe("none");
    await click(tool(root, "top", "draw"));
    await click(answer(root, "top", "withdraw"));
    expect(bar(root, "bottom")?.getAttribute("data-draw")).toBe("none");
    expect(savedGame(test)).not.toBeNull();
  });

  it("lets the offer lapse when a move is played", async () => {
    const { root } = await open(FACE);
    await click(tool(root, "bottom", "draw"));
    await tapMove(root, "e2", "e4");
    expect(bar(root, "top")?.getAttribute("data-draw")).toBe("none");
  });

  it("takes back a ply from either bar and pauses both", async () => {
    const { test, root } = await open(FACE);
    await tapMove(root, "e2", "e4");
    await click(tool(root, "top", "undo"));
    expect(savedGame(test)?.moves).toEqual([]);
    await click(tool(root, "bottom", "pause"));
    expect(root.querySelector('[data-board-hidden="true"]')).not.toBeNull();
    expect(root.querySelector('[data-bar="top"]')).not.toBeNull();
  });
});

describe("remembering the seating", () => {
  it("resumes a face to face game face to face", async () => {
    const { test, root } = await open(FACE);
    await tapMove(root, "e2", "e4");
    expect(savedGame(test)?.flipAfterTurn).toBe(false);
    expect(savedGame(test)?.faceToFace).toBe(true);
    mounted?.unmount();
    mounted = null;
    const again = await reopenSaved({ test, mounted: { unmount() {} } as Mounted, root });
    mounted = again.mounted;
    expect(again.root.querySelectorAll("[data-bar]")).toHaveLength(2);
    expect(again.root.querySelector('[data-piece^="b"][data-rotated="true"]')).not.toBeNull();
    expect(again.root.querySelector('[data-board][data-flipped="false"]')).not.toBeNull();
  });

  it("resumes a side by side game with the single bar", async () => {
    const { test, root } = await open(SIDE);
    await tapMove(root, "e2", "e4");
    mounted?.unmount();
    mounted = null;
    const again = await reopenSaved({ test, mounted: { unmount() {} } as Mounted, root });
    mounted = again.mounted;
    expect(again.root.querySelector("[data-bar]")).toBeNull();
    expect(again.root.querySelector('[data-tool="flip"]')).not.toBeNull();
    expect(again.root.querySelector(".ch-piece--rotated")).toBeNull();
  });

  it("trusts flipAfterTurn over a stale faceToFace flag in a save", () => {
    const stale = { ...gameFrom(START_FEN), faceToFace: true, flipAfterTurn: true };
    const read = validateSave({ game: stale }).game;
    expect(read?.flipAfterTurn).toBe(true);
    expect(read?.faceToFace).toBe(false);
    const other = validateSave({
      game: { ...stale, faceToFace: false, flipAfterTurn: false },
    }).game;
    expect(other?.flipAfterTurn).toBe(false);
    expect(other?.faceToFace).toBe(true);
  });

  it("opens a game with a stale faceToFace flag side by side", async () => {
    const { root } = await open({ faceToFace: true, flipAfterTurn: true });
    expect(root.querySelector("[data-bar]")).toBeNull();
    expect(root.querySelector('[data-panel][data-rotated="true"]')).toBeNull();
    expect(root.querySelector(".ch-piece--rotated")).toBeNull();
  });

  it("still reads a save from before flipAfterTurn existed", () => {
    const legacy = { ...gameFrom(START_FEN), faceToFace: true } as Record<string, unknown>;
    delete legacy.flipAfterTurn;
    const read = validateSave({ game: legacy }).game;
    expect(read?.faceToFace).toBe(true);
    expect(read?.flipAfterTurn).toBe(false);
  });
});
