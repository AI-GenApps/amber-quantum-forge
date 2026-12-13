import { core } from "@web-games/element-forge-core";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  byText,
  click,
  createTestEnv,
  flush,
  KEY_OF,
  type Mounted,
  mountApp,
  press,
  resetDom,
  shownTiles,
  type TestEnv,
} from "./helpers/env";
import { SEED, untilMerge, untilOver } from "./helpers/play";

let mounted: Mounted | null = null;

afterEach(() => {
  mounted?.unmount();
  mounted = null;
  resetDom();
  vi.unstubAllGlobals();
});

const startClassic = async (test: TestEnv = createTestEnv()) => {
  mounted = await mountApp(test.env);
  const root = mounted.container;
  await click(byText(root, "button", "Skip"));
  await click(byText(root, "button", "New game"));
  return { root, test };
};

const stat = (root: HTMLElement, label: string): string => {
  const stats = [...root.querySelectorAll(".ef-stat")];
  const found = stats.find((node) => node.querySelector(".ef-stat__label")?.textContent === label);
  return found?.querySelector(".ef-stat__value")?.textContent ?? "";
};

describe("playing a classic game", () => {
  it("starts on the seeded board with two labelled tiles and the catalyst meter", async () => {
    const { root } = await startClassic();
    const start = core.newGame(SEED);
    expect(root.querySelector("h1")?.textContent).toBe("Classic forge");
    expect(shownTiles(root)).toHaveLength(start.board.filter((cell) => cell !== 0).length);
    expect(stat(root, "Moves")).toBe("0");
    expect(root.querySelector(".ef-meter")?.textContent).toContain("Catalyst in 25 moves");
    expect(root.querySelector('[role="progressbar"]')?.getAttribute("aria-valuenow")).toBe("0");
  });

  it("slides with the arrow keys and W A S D, counting moves and score", async () => {
    const { root } = await startClassic();
    const moves = untilMerge(SEED);
    for (const move of moves) await press(KEY_OF[move] as string);
    expect(stat(root, "Moves")).toBe(String(moves.length));
    expect(Number(stat(root, "Score"))).toBeGreaterThan(0);
    const state = core.replay(SEED, moves);
    expect(Number(stat(root, "Score"))).toBe(state.score);
    expect(shownTiles(root)).toHaveLength(
      moves
        .reduce((state2, move) => core.applyMove(state2, move).state, core.newGame(SEED))
        .board.filter((cell) => cell !== 0).length,
    );
  });

  it("accepts W A S D", async () => {
    const { root } = await startClassic();
    const first = core.legalMoves(core.newGame(SEED))[0] as number;
    await press(["w", "d", "s", "a"][first] as string);
    expect(stat(root, "Moves")).toBe("1");
  });

  it("ignores a swipe that moves nothing and does not count it", async () => {
    const { root, test } = await startClassic();
    const illegal = [0, 1, 2, 3].find((m) => !core.legalMoves(core.newGame(SEED)).includes(m));
    if (illegal !== undefined) {
      await press(KEY_OF[illegal] as string);
      expect(stat(root, "Moves")).toBe("0");
      expect(test.impacts).toContain("notify:warning");
    }
  });

  it("turns a swipe on the board into a move", async () => {
    const { root } = await startClassic();
    const board = root.querySelector<HTMLElement>("[data-board]") as HTMLElement;
    const move = core.legalMoves(core.newGame(SEED))[0] as number;
    const delta = [
      [0, -80],
      [80, 0],
      [0, 80],
      [-80, 0],
    ][move] as [number, number];
    const fire = async (type: string, x: number, y: number) =>
      act(() => {
        board.dispatchEvent(
          new PointerEvent(type, {
            pointerId: 1,
            clientX: x,
            clientY: y,
            bubbles: true,
            button: 0,
          }),
        );
      });
    await fire("pointerdown", 100, 100);
    await fire("pointermove", 100 + delta[0] / 4, 100 + delta[1] / 4);
    expect(stat(root, "Moves")).toBe("0");
    await fire("pointermove", 100 + delta[0], 100 + delta[1]);
    await fire("pointerup", 100 + delta[0], 100 + delta[1]);
    expect(stat(root, "Moves")).toBe("1");
    // One gesture is one move, even though pointer events keep coming.
    await fire("pointermove", 100 + delta[0] * 2, 100 + delta[1] * 2);
    expect(stat(root, "Moves")).toBe("1");
  });

  it("undoes a move, three times at most", async () => {
    const { root } = await startClassic();
    const moves = untilOver(SEED).slice(0, 6);
    for (const move of moves) await press(KEY_OF[move] as string);
    const before = shownTiles(root);
    expect(byText(root, "button", "Undo").textContent).toContain("3 left");
    await click(byText(root, "button", "Undo"));
    expect(stat(root, "Moves")).toBe("5");
    expect(byText(root, "button", "Undo").textContent).toContain("2 left");
    expect(shownTiles(root)).not.toEqual([]);
    await press("z");
    await press("u");
    expect(stat(root, "Moves")).toBe("3");
    const button = byText(root, "button", "Undo") as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.textContent).toContain("none");
    await press("z");
    expect(stat(root, "Moves")).toBe("3");
    expect(before.length).toBeGreaterThan(0);
  });

  it("vibrates and plays feedback when tiles merge", async () => {
    const { test } = await startClassic();
    for (const move of untilMerge(SEED)) await press(KEY_OF[move] as string);
    expect(test.impacts.some((entry) => entry.startsWith("impact:"))).toBe(true);
  });

  it("announces moves and merges in the live region", async () => {
    const { root } = await startClassic();
    const moves = untilMerge(SEED);
    for (const move of moves) await press(KEY_OF[move] as string);
    const text = root.querySelector('[data-live-region="true"]')?.textContent ?? "";
    expect(text).toContain("Moved");
    expect(text).toContain("forged");
    expect(text).toContain("Score");
  });

  it("shows the catalyst when move 25 is played and calls it out", async () => {
    const test = createTestEnv();
    const moves = untilOver(SEED).slice(0, 25);
    expect(moves).toHaveLength(25);
    const { root } = await startClassic(test);
    for (const move of moves) await press(KEY_OF[move] as string);
    expect(root.querySelector(".ef-meter")?.textContent).toContain("Catalyst on the board");
    expect(root.querySelector('.ef-tile[data-tier="catalyst"]')).not.toBeNull();
    expect(
      root.querySelector('.ef-tile[data-tier="catalyst"]')?.getAttribute("aria-label"),
    ).toMatch(/^Catalyst, row \d, column \d$/);
  });

  it("does not move while a sheet is open", async () => {
    const { root } = await startClassic();
    await click(root.querySelector('[aria-label="Open menu"]'));
    expect(root.querySelector('[role="dialog"]')).not.toBeNull();
    await press(KEY_OF[core.legalMoves(core.newGame(SEED))[0] as number] as string);
    expect(stat(root, "Moves")).toBe("0");
    await click(byText(root, "button", "Resume"));
    expect(root.querySelector('[role="dialog"]')).toBeNull();
  });

  it("makes no network calls", async () => {
    const fetchSpy = vi.fn(() => {
      throw new Error("network is off");
    });
    vi.stubGlobal("fetch", fetchSpy);
    const { root } = await startClassic();
    for (const move of untilOver(SEED).slice(0, 10)) await press(KEY_OF[move] as string);
    await click(root.querySelector('[aria-label="Open menu"]'));
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe("the end of a game", () => {
  const nearEnd = async () => {
    const test = createTestEnv();
    const all = untilOver(SEED);
    await test.env.boot();
    test.env.store.update((save) => ({
      ...save,
      onboarded: true,
      classic: { seed: SEED, moves: core.encodeMoves(all.slice(0, -1)), undosLeft: 3 },
    }));
    await test.env.store.flush();
    mounted = await mountApp(test.env);
    const root = mounted.container;
    await click(byText(root, "button", "Continue game"));
    return { root, test, last: all[all.length - 1] as number };
  };

  it("shows the result sheet when no swipe is left, records the game and shares", async () => {
    const { root, test, last } = await nearEnd();
    expect(root.querySelector('[role="dialog"]')).toBeNull();
    await press(KEY_OF[last] as string);
    await flush(750);
    const dialog = root.querySelector('[role="dialog"]');
    expect(dialog?.textContent).toContain("The forge has gone cold");
    expect(dialog?.textContent).toMatch(/Reached \w+/);
    const save = test.env.store.get();
    expect(save.classic).toBeNull();
    expect(save.profile.games).toBe(1);
    expect(save.profile.best).toBeGreaterThan(0);
    expect(save.stats.moves).toBe(1);
    expect(test.impacts).toContain("notify:error");
    await click(byText(root, "button", "Share"));
    expect(test.shared).toHaveLength(1);
    expect(test.shared[0]?.text).toMatch(
      /^I forged \w+ in Element Forge with \d+ points in \d+ moves\.$/,
    );
    expect(root.textContent).toContain("Copied to the clipboard");
    await click(byText(root, "button", "Play again"));
    expect(root.querySelector('[role="dialog"]')).toBeNull();
    expect(test.env.store.get().classic?.moves).toBe("");
    expect(root.querySelector(".ef-stat__value")?.textContent).toBe("0");
  });

  it("ends a game on request and counts it", async () => {
    const { root, test } = await (async () => {
      const started = await startClassic();
      for (const move of untilOver(SEED).slice(0, 4)) await press(KEY_OF[move] as string);
      return started;
    })();
    await click(root.querySelector('[aria-label="Open menu"]'));
    await click(byText(root, "button", "End this game"));
    expect(root.querySelector('[role="dialog"]')?.textContent).toContain("End this game?");
    await click(byText(root, "button", "End game"));
    expect(root.querySelector('[role="dialog"]')?.textContent).toContain("Game ended");
    expect(test.env.store.get().profile.games).toBe(1);
    expect(test.env.store.get().classic).toBeNull();
  });
});
