import { START_FEN, timeControl } from "@web-games/chess-core";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { tapMove } from "./helpers/board";
import {
  clockOf,
  clockText,
  openSaved,
  pausedClock,
  resumeButton,
  savedClockGame,
  text,
} from "./helpers/clock";
import {
  byText,
  click,
  createTestEnv,
  flush,
  type Mounted,
  mountApp,
  removeAnimate,
} from "./helpers/env";
import { clickTool, savedGame, saveOf, sheetText } from "./helpers/play";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
});

const BLITZ = timeControl(3, 2);

const startPass = async (control = "3+2") => {
  const test = await createTestEnv({ route: { name: "setup", params: { mode: "pass" } } });
  mounted = await mountApp(test.env);
  const root = mounted.container;
  await click(root.querySelector(`[data-time="${control}"]`));
  await click(byText(root, "button", "Start game"));
  return { test, root };
};

const noFlip = (
  base: Parameters<NonNullable<Parameters<typeof createTestEnv>[0]>["save"] & {}>[0],
) => ({
  ...base,
  settings: { ...base.settings, flipBoard: false },
});

describe("clocks in a game", () => {
  it("runs only the side to move and highlights it", async () => {
    const { test, root } = await startPass();
    expect(root.querySelector('[data-panel="bottom"]')?.getAttribute("data-active")).toBe("true");
    await test.time.advance(5000);
    expect(clockText(root, "bottom")).toBe("2:55");
    expect(clockText(root, "top")).toBe("3:00");
  });

  it("hands over and adds the increment after each move", async () => {
    const test = await createTestEnv({
      save: noFlip,
      route: { name: "setup", params: { mode: "pass" } },
    });
    mounted = await mountApp(test.env);
    const root = mounted.container;
    await click(root.querySelector('[data-time="3+2"]'));
    await click(byText(root, "button", "Start game"));
    await test.time.advance(10_000);
    await tapMove(root, "e2", "e4");
    expect(clockText(root, "bottom")).toBe("2:52");
    await test.time.advance(4000);
    expect(clockText(root, "top")).toBe("2:56");
    await tapMove(root, "e7", "e5");
    expect(clockText(root, "top")).toBe("2:58");
    expect(root.querySelector('[data-panel="bottom"]')?.getAttribute("data-active")).toBe("true");
  });

  it("warns under 20 seconds and ticks in the last ten", async () => {
    const { test, root } = await startPass("1+0");
    expect(root.querySelector('[data-clock-slot="bottom"]')?.getAttribute("data-low")).toBe(
      "false",
    );
    await test.time.advance(41_000);
    expect(clockText(root, "bottom")).toBe("0:19");
    expect(root.querySelector('[data-clock-slot="bottom"]')?.getAttribute("data-low")).toBe("true");
    expect(root.querySelector('[data-clock-slot="top"]')?.getAttribute("data-low")).toBe("false");
    const before = test.events.filter((event) => event === "select").length;
    await test.time.advance(10_000);
    expect(test.events.filter((event) => event === "select").length).toBeGreaterThan(before);
  });

  it("gives clocks an accessible name", async () => {
    const { root } = await startPass("10+0");
    const clock = root.querySelector('[data-clock-slot="bottom"]');
    expect(clock?.getAttribute("role")).toBe("timer");
    expect(clock?.getAttribute("aria-label")).toBe("White clock, 10 min 0 s left");
  });
});

describe("flag", () => {
  it("ends the game on time with the right result in the sheet, history and PGN", async () => {
    const { test, root } = await startPass("1+0");
    await test.time.advance(61_000);
    expect(sheetText()).toMatch(/Black wins/);
    expect(sheetText()).toMatch(/on time/);
    expect(sheetText()).toMatch(/Time control 1\+0/);
    expect(clockText(root, "bottom")).toBe("0:00.0");
    expect(savedGame(test)).toBeNull();
    const record = saveOf(test).history[0];
    expect(record?.result).toBe("0-1");
    expect(record?.pgn).toContain('[TimeControl "60+0"]');
    expect(record?.pgn).toContain('[Termination "time forfeit"]');
    expect(record?.pgn).toContain('[Result "0-1"]');
    await click(byText(document, ".wg-sheet button", "Share game"));
    expect(test.shares[0]?.text).toContain('[TimeControl "60+0"]');
  });

  it("shows the flag in the history list", async () => {
    const { test } = await startPass("1+0");
    await test.time.advance(61_000);
    test.router.reset("history");
    await flush();
    const row = mounted?.container.querySelector("[data-history-id]");
    expect(row?.getAttribute("aria-label")).toMatch(/0-1, on time/);
    expect(row?.getAttribute("aria-label")).toMatch(/1\+0/);
    expect(text(mounted?.container ?? document, "[data-history-time]")).toMatch(/^1\+0/);
  });

  it("makes black win when black has time and white flags with a move left to play", async () => {
    const game = savedClockGame(START_FEN, pausedClock(BLITZ, 179_000), ["e4", "e5"]);
    const { test, root } = await openSaved(game);
    expect(root.querySelector("[data-board-hidden]")).not.toBeNull();
    await click(resumeButton(root));
    await test.time.advance(1500);
    expect(sheetText()).toMatch(/Black wins/);
    expect(saveOf(test).history[0]?.result).toBe("0-1");
  });

  it("is a draw when the opponent cannot checkmate", async () => {
    const game = savedClockGame(
      "4k3/8/8/8/8/8/8/R3K3 w - - 0 1",
      pausedClock(timeControl(1, 0), 59_000),
    );
    const { test, root } = await openSaved(game);
    await click(resumeButton(root));
    await test.time.advance(2000);
    expect(sheetText()).toMatch(/Draw/);
    expect(sheetText()).toMatch(/too little material/);
    const record = saveOf(test).history[0];
    expect(record?.result).toBe("1/2-1/2");
    expect(record?.pgn).toContain('[TimeControl "60+0"]');
    expect(record?.pgn).toContain('[Termination "time forfeit"]');
    expect(root.querySelector("[data-history-id]")).toBeNull();
  });

  it("stores [TimeControl] as a dash for a game without a clock", async () => {
    const test = await createTestEnv({ route: { name: "setup", params: { mode: "pass" } } });
    mounted = await mountApp(test.env);
    const root = mounted.container;
    await click(root.querySelector('[data-time="none"]'));
    await click(byText(root, "button", "Start game"));
    await clickTool(root, "resign");
    await click(byText(document, ".wg-sheet button", "Resign"));
    const pgn = saveOf(test).history[0]?.pgn ?? "";
    expect(pgn).toContain('[TimeControl "-"]');
    expect(pgn).not.toContain("Termination");
    expect(sheetText()).not.toMatch(/Time control/);
  });
});

describe("pause", () => {
  it("stops the clocks, hides the board and resumes", async () => {
    const { test, root } = await startPass("10+0");
    await test.time.advance(3000);
    expect(clockText(root, "bottom")).toBe("9:57");
    await clickTool(root, "pause");
    expect(root.querySelector("[data-board-hidden]")).not.toBeNull();
    expect(root.querySelector("[data-board]")).toBeNull();
    expect(text(root, ".ch-banner-text")).toBe("Paused");
    await test.time.advance(60_000);
    expect(clockText(root, "bottom")).toBe("9:57");
    await click(resumeButton(root));
    expect(root.querySelector("[data-board]")).not.toBeNull();
    await test.time.advance(2000);
    expect(clockText(root, "bottom")).toBe("9:55");
  });

  it("pauses an untimed pass game too and hides the board", async () => {
    const { root } = await startPass("none");
    await clickTool(root, "pause");
    expect(root.querySelector("[data-board]")).toBeNull();
    await click(resumeButton(root));
    expect(root.querySelector("[data-board]")).not.toBeNull();
  });

  it("stops the clocks while the menu is open", async () => {
    const { test, root } = await startPass("10+0");
    await click(root.querySelector('button[aria-label="Menu"]'));
    await test.time.advance(30_000);
    await click(byText(document, ".wg-sheet button", "Resume"));
    expect(clockText(root, "bottom")).toBe("10:00");
    await test.time.advance(1000);
    expect(clockText(root, "bottom")).toBe("9:59");
  });

  it("pauses when the app goes to the background", async () => {
    const { test, root } = await startPass("10+0");
    await test.time.advance(2000);
    test.lifecycle.pause();
    await flush();
    await test.time.advance(60_000);
    expect(root.querySelector("[data-board-hidden]")).not.toBeNull();
    expect(savedGame(test)?.clock?.remaining).toEqual([598_000, 600_000]);
  });
});

describe("reload", () => {
  it("restores the clocks, paused, after a reload", async () => {
    const first = await startPass("3+2");
    await first.test.time.advance(10_000);
    await tapMove(first.root, "e2", "e4");
    await first.test.time.advance(4000);
    await clickTool(first.root, "pause");
    await first.test.env.services.store.flush();
    mounted?.unmount();
    document.body.replaceChildren();
    const test = await createTestEnv({
      adapter: first.test.adapter,
      route: {
        name: "game",
        params: { mode: "pass", opponent: null, side: "white", resume: true },
      },
    });
    mounted = await mountApp(test.env);
    const root = mounted.container;
    expect(clockOf(root, "white")).toBe("2:52");
    expect(clockOf(root, "black")).toBe("2:56");
    expect(root.querySelector("[data-board-hidden]")).not.toBeNull();
    await test.time.advance(30_000);
    expect(clockOf(root, "black")).toBe("2:56");
    await click(resumeButton(root));
    await test.time.advance(6000);
    expect(clockOf(root, "black")).toBe("2:50");
    expect(savedGame(test)?.moves).toEqual(["e4"]);
  });

  it("does not charge time for a game left on screen when it was closed", async () => {
    const first = await startPass("10+0");
    await first.test.time.advance(7000);
    await act(() => mounted?.unmount());
    await first.test.env.services.store.flush();
    expect(saveOf(first.test).game?.clock?.remaining).toEqual([593_000, 600_000]);
  });
});

describe("pass and play banner and tools", () => {
  it("capitalises the turn banner and follows the turn", async () => {
    const test = await createTestEnv({
      save: noFlip,
      route: { name: "setup", params: { mode: "pass" } },
    });
    mounted = await mountApp(test.env);
    const root = mounted.container;
    await click(byText(root, "button", "Start game"));
    expect(text(root, ".ch-banner-text")).toBe("White to move");
    await tapMove(root, "e2", "e4");
    expect(text(root, ".ch-banner-text")).toBe("Black to move");
    expect(root.querySelector('[data-tool="hint"]')).toBeNull();
  });

  it("lets undo restore the side whose clock runs", async () => {
    const { test, root } = await startPass("3+2");
    await tapMove(root, "e2", "e4");
    await test.time.advance(1000);
    await clickTool(root, "undo");
    expect(root.querySelector('[data-panel][data-active="true"]')?.getAttribute("data-side")).toBe(
      "white",
    );
    expect(savedGame(test)?.clock?.turn).toBe(0);
  });
});
