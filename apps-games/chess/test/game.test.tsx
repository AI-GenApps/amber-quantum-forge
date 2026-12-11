import { BLACK, PERSONAS, type PersonaId, START_FEN, WHITE } from "@web-games/chess-core";
import { afterEach, describe, expect, it } from "vitest";
import { pieceAt, tapMove } from "./helpers/board";
import {
  click,
  createTestEnv,
  flush,
  type Mounted,
  mountApp,
  removeAnimate,
  type TestEnv,
} from "./helpers/env";
import { gameFrom, resumeRoute, withGame } from "./helpers/games";
import {
  clickSheetButton,
  clickTool,
  playToResult,
  savedGame,
  saveOf,
  sheetText,
  strongPicker,
} from "./helpers/play";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
});

const startAi = async (
  opponent: PersonaId,
  side: "white" | "black" = "white",
  tweak?: Parameters<typeof createTestEnv>[0],
) => {
  const test = await createTestEnv({
    ...tweak,
    save: (base) => ({ ...base, settings: { ...base.settings, autoQueen: true } }),
    route: { name: "game", params: { mode: "ai", opponent, side, resume: false } },
  });
  mounted = await mountApp(test.env);
  await flush(8);
  return { test, root: mounted.container };
};

const humanPicker = (opponent: PersonaId) =>
  strongPicker(opponent === "cordelia" ? "pip" : "cordelia");

describe("scripted games to a result with zero delay", () => {
  for (const persona of PERSONAS) {
    it(`plays a full game against ${persona.name}`, async () => {
      const { test, root } = await startAi(persona.id);
      const finished = await playToResult(test, root, WHITE, humanPicker(persona.id), 300);
      expect(finished).toBe(true);
      expect(savedGame(test)).toBeNull();
      expect(saveOf(test).history).toHaveLength(1);
      expect(document.querySelector('[data-result-reason="checkmate"]')).not.toBeNull();
      expect(["1-0", "0-1"]).toContain(saveOf(test).history[0]?.result);
      expect(test.waits.length).toBeGreaterThan(0);
    });
  }

  it("lets the AI open when the player is black", async () => {
    const { test, root } = await startAi("pip", "black");
    await flush(8);
    const game = savedGame(test);
    expect(game?.moves.length).toBe(1);
    expect(game?.playerColor).toBe(BLACK);
    expect(root.querySelector('[data-board][data-flipped="true"]')).not.toBeNull();
  });
});

describe("casual markers", () => {
  it("marks the game casual after a takeback", async () => {
    const { test, root } = await startAi("ravi");
    expect(root.querySelector('.ch-chip[data-rated="true"]')).not.toBeNull();
    await tapMove(root, "e2", "e4");
    await flush(8);
    expect(savedGame(test)?.moves.length).toBe(2);
    await clickTool(root, "undo");
    expect(savedGame(test)?.moves.length).toBe(0);
    expect(savedGame(test)?.takebacks).toBe(1);
    expect(root.querySelector('.ch-chip[data-rated="false"]')).not.toBeNull();
    expect(pieceAt(root, "e2")).toBe("wp");
  });

  it("marks the game casual after a hint and caps hints at three", async () => {
    const { test, root } = await startAi("ravi");
    await clickTool(root, "hint");
    expect(savedGame(test)?.hintsUsed).toBe(1);
    expect(root.querySelector('.ch-chip[data-rated="false"]')).not.toBeNull();
    expect(root.querySelector("[data-hint-arrow], [data-hint-square]")).not.toBeNull();
    await clickTool(root, "hint");
    await clickTool(root, "hint");
    expect(savedGame(test)?.hintsUsed).toBe(3);
    expect(root.querySelector('[data-tool="hint"]')?.hasAttribute("disabled")).toBe(true);
  });

  it("does not rate a casual game", async () => {
    const { test, root } = await startAi("pip");
    await clickTool(root, "hint");
    await clickTool(root, "resign");
    await clickSheetButton("Resign");
    expect(saveOf(test).rating.ratedGames).toBe(0);
    expect(document.querySelector("[data-result-casual]")).not.toBeNull();
  });
});

describe("resign and draw", () => {
  it("asks before resigning and can be cancelled", async () => {
    const { test, root } = await startAi("pip");
    await clickTool(root, "resign");
    expect(sheetText()).toMatch(/Resign this game/);
    await clickSheetButton("Cancel");
    expect(savedGame(test)).not.toBeNull();
    await clickTool(root, "resign");
    await clickSheetButton("Resign");
    expect(savedGame(test)).toBeNull();
    expect(sheetText()).toMatch(/You lost/);
    expect(document.querySelector('[data-result-reason="resign"]')).not.toBeNull();
    expect(saveOf(test).history[0]?.result).toBe("0-1");
  });

  it("updates the rating after a rated loss", async () => {
    const { test, root } = await startAi("pip");
    await clickTool(root, "resign");
    await clickSheetButton("Resign");
    expect(saveOf(test).rating.ratedGames).toBe(1);
    expect(document.querySelector("[data-result-rating]")).not.toBeNull();
  });

  it("declines an early draw offer with a short line", async () => {
    const { test, root } = await startAi("pip");
    await clickTool(root, "draw");
    expect(root.querySelector("[data-note]")?.textContent).toMatch(/Too early/);
    expect(savedGame(test)).not.toBeNull();
  });

  it("accepts a draw at move 30 when its score is level", async () => {
    const game = gameFrom("4k3/p7/8/8/8/8/P7/4K3 w - - 0 30", {
      mode: "ai",
      opponent: "ravi",
    });
    const test = await createTestEnv({ save: withGame(game), route: resumeRoute(game) });
    mounted = await mountApp(test.env);
    await flush(6);
    await clickTool(mounted.container, "draw");
    expect(savedGame(test)).toBeNull();
    expect(sheetText()).toMatch(/Draw/);
    expect(document.querySelector('[data-result-reason="agreed"]')).not.toBeNull();
  });

  it("declines at move 30 when the AI is clearly better", async () => {
    const game = gameFrom("q3k3/8/8/8/8/8/8/4K3 w - - 0 30", { mode: "ai", opponent: "ravi" });
    const test = await createTestEnv({ save: withGame(game), route: resumeRoute(game) });
    mounted = await mountApp(test.env);
    await flush(6);
    await clickTool(mounted.container, "draw");
    expect(savedGame(test)).not.toBeNull();
    expect(mounted.container.querySelector("[data-note]")?.textContent).toMatch(/declines/);
  });

  it("accepts a draw in pass and play after a confirmation", async () => {
    const game = gameFrom(START_FEN);
    const test = await createTestEnv({ save: withGame(game), route: resumeRoute(game) });
    mounted = await mountApp(test.env);
    await clickTool(mounted.container, "draw");
    expect(sheetText()).toMatch(/Offer a draw/);
    await clickSheetButton("Offer draw");
    expect(sheetText()).toMatch(/Draw/);
  });
});

describe("autosave and resume", () => {
  const reopen = async (test: TestEnv) => {
    mounted?.unmount();
    mounted = null;
    await test.env.services.store.flush();
    const again = await createTestEnv({ adapter: test.adapter });
    mounted = await mountApp(again.env);
    return again;
  };

  it("restores the exact position and options after a restart", async () => {
    const { test, root } = await startAi("ravi");
    await tapMove(root, "e2", "e4");
    await flush(8);
    await clickTool(root, "hint");
    const before = savedGame(test);
    expect(before?.moves.length).toBe(2);
    const again = await reopen(test);
    const restored = savedGame(again);
    expect(restored).toEqual(before);
    const root2 = mounted?.container as HTMLElement;
    await click(root2.querySelector('[data-continue="true"]') ?? root2.querySelector("button"));
    await flush(6);
    expect(pieceAt(root2, "e4")).toBe("wp");
    expect(root2.querySelector('.ch-chip[data-rated="false"]')).not.toBeNull();
    expect(root2.querySelector('[data-tool="hint"]')?.textContent).toMatch(/2 left/);
  });

  it("writes the game to storage after every move", async () => {
    const game = gameFrom(START_FEN);
    const test = await createTestEnv({ save: withGame(game), route: resumeRoute(game) });
    mounted = await mountApp(test.env);
    await tapMove(mounted.container, "d2", "d4");
    expect(savedGame(test)?.moves).toEqual(["d4"]);
    await test.env.services.store.flush();
    const stored = await test.adapter.get("chess.save");
    expect(stored).toContain("d4");
  });
});

describe("pass and play", () => {
  it("keeps the board still when flip is off", async () => {
    const game = gameFrom(START_FEN);
    const test = await createTestEnv({
      save: (base) => ({
        ...withGame(game)(base),
        settings: { ...base.settings, flipBoard: false },
      }),
      route: resumeRoute(game),
    });
    mounted = await mountApp(test.env);
    await tapMove(mounted.container, "e2", "e4");
    expect(mounted.container.querySelector('[data-board][data-flipped="false"]')).not.toBeNull();
  });

  it("flips to the side to move when flip is on", async () => {
    const game = gameFrom(START_FEN);
    const test = await createTestEnv({
      save: (base) => ({
        ...withGame(game)(base),
        settings: { ...base.settings, flipBoard: true },
      }),
      route: resumeRoute(game),
    });
    mounted = await mountApp(test.env);
    const root = mounted.container;
    expect(root.querySelector('[data-board][data-flipped="false"]')).not.toBeNull();
    await tapMove(root, "e2", "e4");
    expect(root.querySelector('[data-board][data-flipped="true"]')).not.toBeNull();
    await tapMove(root, "e7", "e5");
    expect(root.querySelector('[data-board][data-flipped="false"]')).not.toBeNull();
  });

  it("lets either side take back a move", async () => {
    const game = gameFrom(START_FEN);
    const test = await createTestEnv({ save: withGame(game), route: resumeRoute(game) });
    mounted = await mountApp(test.env);
    await tapMove(mounted.container, "e2", "e4");
    await clickTool(mounted.container, "undo");
    expect(savedGame(test)?.moves).toEqual([]);
  });

  it("asks for confirmation when the confirm moves setting is on", async () => {
    const game = gameFrom(START_FEN);
    const test = await createTestEnv({
      save: (base) => ({
        ...withGame(game)(base),
        settings: { ...base.settings, confirmMoves: true },
      }),
      route: resumeRoute(game),
    });
    mounted = await mountApp(test.env);
    const root = mounted.container;
    await tapMove(root, "e2", "e4");
    expect(savedGame(test)?.moves).toEqual([]);
    expect(root.querySelector("[data-confirm-bar]")).not.toBeNull();
    await click(
      root.querySelector(
        "[data-confirm-bar] button.wg-btn--primary, [data-confirm-bar] button:last-child",
      ),
    );
    expect(savedGame(test)?.moves).toEqual(["e4"]);
  });
});
