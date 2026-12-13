import { core } from "@web-games/element-forge-core";
import { afterEach, describe, expect, it } from "vitest";
import {
  byText,
  click,
  createTestEnv,
  DAY,
  KEY_OF,
  type Mounted,
  mountApp,
  press,
  resetDom,
  shownTiles,
  type TestEnv,
} from "./helpers/env";
import { untilOver } from "./helpers/play";

let mounted: Mounted | null = null;

afterEach(() => {
  mounted?.unmount();
  mounted = null;
  resetDom();
});

const stat = (root: HTMLElement, label: string): string =>
  [...root.querySelectorAll(".ef-stat")]
    .find((node) => node.querySelector(".ef-stat__label")?.textContent === label)
    ?.querySelector(".ef-stat__value")?.textContent ?? "";

const openDaily = async (test: TestEnv) => {
  mounted = await mountApp(test.env);
  const root = mounted.container;
  const skip = [...root.querySelectorAll("button")].find((b) => b.textContent === "Skip");
  if (skip) await click(skip);
  await click(byText(root, "button", "Daily forge"));
  return root;
};

const boardOf = (state: { board: readonly number[] }): string[] =>
  state.board.flatMap((cell, index) => (cell === 0 ? [] : [`${cell}@${index}`]));

describe("daily board", () => {
  it("plays the board seeded by core.dailySeed, with no undo", async () => {
    const test = createTestEnv();
    const root = await openDaily(test);
    expect(root.querySelector("h1")?.textContent).toBe("Daily forge");
    expect(root.textContent).toContain(`Today: ${DAY}`);
    await click(byText(root, "button", "Play today's board"));
    expect(root.querySelector("h1")?.textContent).toBe("Daily forge");
    const seed = core.dailySeed(DAY);
    expect(test.env.store.get().daily?.run.seed).toBe(seed);
    const expected = core.newGame(seed);
    expect(shownTiles(root)).toHaveLength(boardOf(expected).length);
    const undo = byText(root, "button", "No undo") as HTMLButtonElement;
    expect(undo.disabled).toBe(true);
    const moves = untilOver(seed).slice(0, 5);
    for (const move of moves) await press(KEY_OF[move] as string);
    expect(stat(root, "Moves")).toBe("5");
    await press("z");
    expect(stat(root, "Moves")).toBe("5");
    expect(test.env.store.get().daily?.run.moves).toBe(core.encodeMoves(moves));
  });

  it("resumes the same attempt after a reload", async () => {
    const first = createTestEnv();
    let root = await openDaily(first);
    await click(byText(root, "button", "Play today's board"));
    const seed = core.dailySeed(DAY);
    for (const move of untilOver(seed).slice(0, 7)) await press(KEY_OF[move] as string);
    const tiles = shownTiles(root);
    await first.env.store.flush();
    mounted?.unmount();
    resetDom();
    const second = createTestEnv({ adapter: first.adapter });
    root = await openDaily(second);
    expect(root.textContent).toContain("Resume today's board");
    await click(byText(root, "button", "Resume today's board"));
    expect(shownTiles(root)).toEqual(tiles);
    expect(stat(root, "Moves")).toBe("7");
  });

  it("allows one attempt: after the board ends it can only be viewed", async () => {
    const test = createTestEnv();
    const seed = core.dailySeed(DAY);
    const all = untilOver(seed);
    await test.env.boot();
    test.env.store.update((save) => ({
      ...save,
      onboarded: true,
      daily: {
        date: DAY,
        run: { seed, moves: core.encodeMoves(all.slice(0, -1)), undosLeft: 0 },
        status: "playing",
        score: 0,
        tier: 0,
        moveCount: all.length - 1,
      },
    }));
    await test.env.store.flush();
    const root = await openDaily(test);
    await click(byText(root, "button", "Resume today's board"));
    await press(KEY_OF[all[all.length - 1] as number] as string);
    const finished = test.env.store.get();
    expect(finished.daily?.status).toBe("finished");
    expect(finished.streak.count).toBe(1);
    expect(finished.stats.dailiesPlayed).toBe(1);
    await new Promise((resolve) => setTimeout(resolve, 750));
    await click(byText(root, "button", "Share"));
    expect(test.shared[0]?.text).toContain(`daily ${DAY}`);
    await click(byText(root, "button", "Home"));
    await click(byText(root, "button", "Daily forge"));
    expect(root.querySelector('[data-daily-result="true"]')?.textContent).toContain(
      "Today's board is done",
    );
    expect(root.textContent).not.toContain("Play today's board");
    expect(root.textContent).not.toContain("Resume today's board");
    await click(byText(root, "button", "View the final board"));
    expect(root.textContent).toContain("This is your final board for today.");
    const before = shownTiles(root);
    for (const move of [0, 1, 2, 3]) await press(KEY_OF[move] as string);
    expect(shownTiles(root)).toEqual(before);
    expect(test.env.store.get().daily?.status).toBe("finished");
  });

  it("uses the day up when the player ends the board early, and offers a new one tomorrow", async () => {
    const test = createTestEnv();
    let root = await openDaily(test);
    await click(byText(root, "button", "Play today's board"));
    await press(KEY_OF[untilOver(core.dailySeed(DAY))[0] as number] as string);
    await click(root.querySelector('[aria-label="Open menu"]'));
    await click(byText(root, "button", "End this game"));
    expect(root.querySelector('[role="dialog"]')?.textContent).toContain("counts as played");
    await click(byText(root, "button", "End game"));
    expect(test.env.store.get().daily?.status).toBe("gave-up");
    await click(byText(root, "button", "Home"));
    expect(root.querySelector("h1")?.textContent).toBe("Element Forge");
    expect(root.textContent).toContain("Done:");
    await click(byText(root, "button", "Daily forge"));
    expect(root.textContent).toContain("You ended today's board early.");
    expect(root.textContent).not.toContain("Play today's board");

    // The next UTC day is a new board.
    await test.env.store.flush();
    mounted?.unmount();
    resetDom();
    const next = createTestEnv({
      adapter: test.adapter,
      clock: { now: new Date("2026-12-14T00:00:05Z") },
    });
    root = await openDaily(next);
    expect(root.textContent).toContain("Today: 2026-12-14");
    await click(byText(root, "button", "Play today's board"));
    expect(next.env.store.get().daily?.date).toBe("2026-12-14");
    expect(next.env.store.get().daily?.run.seed).toBe(core.dailySeed("2026-12-14"));
    expect(next.env.store.get().streak.count).toBe(1);
  });
});
