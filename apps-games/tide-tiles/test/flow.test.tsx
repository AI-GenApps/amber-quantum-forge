import { newGame } from "@web-games/tide-tiles-core";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { GAME_TITLE } from "../src/brand";
import { drag, press } from "./helpers/dom";
import {
  button,
  click,
  createTestEnv,
  flush,
  go,
  type Mounted,
  mountApp,
  type TestEnv,
} from "./helpers/env";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  document.body.replaceChildren();
  document.documentElement.removeAttribute("style");
});

/** Pretends the intro was seen on an earlier launch (boot reads storage, so write it through). */
const seenIntro = async (test: TestEnv): Promise<void> => {
  test.services.meta.update((m) => ({ ...m, onboarded: true }));
  await test.services.flush();
};

const open = async (test: TestEnv): Promise<HTMLElement> => {
  mounted = await mountApp(test.env);
  return mounted.container;
};

const screenOf = (root: HTMLElement): string | null =>
  root.querySelector("[data-screen]")?.getAttribute("data-screen") ?? null;

describe("first launch and onboarding", () => {
  it("shows the intro first, with the game name as the single h1", async () => {
    const root = await open(createTestEnv());
    expect(screenOf(root)).toBe("onboarding");
    const h1 = root.querySelectorAll("h1");
    expect(h1).toHaveLength(1);
    expect(h1[0]?.textContent).toBe(GAME_TITLE);
  });

  it("walks three cards, then lands on home and never shows the intro again", async () => {
    const test = createTestEnv();
    const root = await open(test);
    const steps: string[] = [];
    for (let i = 0; i < 2; i += 1) {
      steps.push(root.querySelector("[data-step]")?.getAttribute("data-step") ?? "");
      await click(button(root, "Next"));
    }
    steps.push(root.querySelector("[data-step]")?.getAttribute("data-step") ?? "");
    expect(steps).toEqual(["swipe", "merge", "tide"]);
    await click(button(root, "Let's play"));
    expect(screenOf(root)).toBe("home");
    expect(test.services.meta.get().onboarded).toBe(true);
    await test.services.flush();

    mounted?.unmount();
    const second = createTestEnv({ adapter: test.adapter });
    const next = await open(second);
    expect(screenOf(next)).toBe("home");
  });

  it("can be skipped, and replayed from settings without resetting anything", async () => {
    const test = createTestEnv();
    const root = await open(test);
    await click(button(root, "Skip"));
    expect(screenOf(root)).toBe("home");
    await click(button(root, "Settings"));
    await click(button(root, "Replay the intro"));
    expect(screenOf(root)).toBe("onboarding");
    await click(button(root, "Skip"));
    expect(screenOf(root)).toBe("settings");
  });
});

describe("home", () => {
  it("offers Continue only while a run is saved, and asks before replacing it", async () => {
    const test = createTestEnv();
    await seenIntro(test);
    const root = await open(test);
    expect(() => button(root, "Continue run")).toThrow();
    await click(button(root, "New game"));
    expect(screenOf(root)).toBe("game");
    await press("ArrowLeft");
    await press("ArrowDown");
    await act(() => test.router.reset("home"));
    await flush();
    expect(button(root, "Continue run")).toBeTruthy();
    await click(button(root, "New game"));
    expect(screenOf(root)).toBe("home");
    expect(root.querySelector('[role="dialog"]')?.textContent).toContain("Start a new run?");
    await click(button(root, "New run"));
    expect(screenOf(root)).toBe("game");
    expect(test.services.save.get().gamesPlayed).toBe(1);
  });

  it("summarises the daily board and opens it", async () => {
    const test = createTestEnv();
    await seenIntro(test);
    const root = await open(test);
    expect(root.querySelector("[data-daily-card]")?.textContent).toContain(
      "Today's board is waiting",
    );
    await click(root.querySelector("[data-daily-card]") as HTMLElement);
    expect(screenOf(root)).toBe("daily");
  });
});

describe("playing with touch and keyboard", () => {
  const startGame = async (test: TestEnv): Promise<HTMLElement> => {
    await seenIntro(test);
    const root = await open(test);
    await click(button(root, "New game"));
    return root;
  };

  it("draws the board the core dealt: one tile per tile, with the right tiers", async () => {
    const test = createTestEnv({ seed: 4242 });
    const root = await startGame(test);
    const expected = newGame(4242).board;
    const tiles = [...root.querySelectorAll<HTMLElement>("[data-tile]")];
    expect(tiles).toHaveLength(expected.filter((t) => t > 0).length);
    for (const tile of tiles) {
      expect(expected[Number(tile.dataset.cell)]).toBe(Number(tile.dataset.tier));
    }
    expect(root.querySelector("[data-stat='score'] .tt-stat-value")?.textContent).toBe("0");
  });

  it("moves on a swipe in each direction and on the keyboard", async () => {
    const test = createTestEnv({ seed: 4242 });
    const root = await startGame(test);
    const board = root.querySelector("[data-board]") as HTMLElement;
    const swipes = (): number => test.session.view.get()?.state.swipes ?? -1;
    const gestures: Array<[number, number]> = [
      [-70, 0],
      [0, 70],
      [70, 0],
      [0, -70],
    ];
    let expected = 0;
    for (const [dx, dy] of gestures) {
      const before = swipes();
      await drag(board, dx, dy);
      if (swipes() > before) expected += 1;
    }
    expect(swipes()).toBe(expected);
    expect(expected).toBeGreaterThan(1);

    const beforeKeys = swipes();
    for (const key of ["ArrowLeft", "a", "ArrowDown", "s", "ArrowRight", "d", "ArrowUp", "w"]) {
      await press(key);
    }
    expect(swipes()).toBeGreaterThan(beforeKeys);
    expect(root.querySelector("[data-stat='swipes'] .tt-stat-value")?.textContent).toBe(
      String(swipes()),
    );
  });

  it("does not move on a short touch or while a sheet is open", async () => {
    const test = createTestEnv({ seed: 4242 });
    const root = await startGame(test);
    const board = root.querySelector("[data-board]") as HTMLElement;
    await drag(board, 8, 3);
    expect(test.session.view.get()?.state.swipes).toBe(0);
    await click(button(root, "Menu"));
    await press("ArrowLeft");
    await press("ArrowDown");
    expect(test.session.view.get()?.state.swipes).toBe(0);
  });

  it("undoes a swipe from the button and the keyboard, three times at most", async () => {
    const test = createTestEnv({ seed: 4242 });
    const root = await startGame(test);
    const undo = (): HTMLButtonElement =>
      root.querySelector("[aria-label^='Undo']") as HTMLButtonElement;
    expect(undo().disabled).toBe(true);
    for (const key of [
      "ArrowLeft",
      "ArrowDown",
      "ArrowRight",
      "ArrowUp",
      "ArrowLeft",
      "ArrowDown",
    ]) {
      await press(key);
    }
    const played = test.session.view.get()?.state.swipes ?? 0;
    expect(undo().getAttribute("aria-label")).toBe("Undo, 3 left");
    await click(undo());
    expect(test.session.view.get()?.state.swipes).toBe(played - 1);
    await press("z", { ctrlKey: true });
    expect(test.session.view.get()?.state.swipes).toBe(played - 2);
    await press("u");
    expect(test.session.view.get()?.state.swipes).toBe(played - 3);
    expect(undo().disabled).toBe(true);
    expect(undo().getAttribute("aria-label")).toBe("Undo, none left");
  });

  it("resumes the same run after the page is reloaded", async () => {
    const test = createTestEnv({ seed: 4242 });
    const root = await startGame(test);
    for (const key of ["ArrowLeft", "ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft"])
      await press(key);
    const state = test.session.view.get()?.state;
    const tiles = [...root.querySelectorAll<HTMLElement>("[data-tile]:not(.tt-tile--ghost)")]
      .map((t) => `${t.dataset.cell}:${t.dataset.tier}`)
      .sort();
    await test.services.flush();
    mounted?.unmount();

    const again = createTestEnv({ adapter: test.adapter, seed: 1 });
    const next = await open(again);
    expect(screenOf(next)).toBe("home");
    await click(button(next, "Continue run"));
    expect(again.session.view.get()?.state).toEqual(state);
    const after = [...next.querySelectorAll<HTMLElement>("[data-tile]")]
      .map((t) => `${t.dataset.cell}:${t.dataset.tier}`)
      .sort();
    expect(after).toEqual(tiles);
  });

  it("keeps the run when visiting settings from the menu and coming back", async () => {
    const test = createTestEnv({ seed: 4242 });
    const root = await startGame(test);
    for (const key of ["ArrowLeft", "ArrowDown", "ArrowRight"]) await press(key);
    const state = test.session.view.get()?.state;
    await click(button(root, "Menu"));
    await click(button(root, "Settings"));
    expect(screenOf(root)).toBe("settings");
    await click(button(root, "Back"));
    expect(screenOf(root)).toBe("game");
    expect(test.session.view.get()?.state).toEqual(state);
  });

  it("ends in a result sheet that shares text and plays again", async () => {
    const test = createTestEnv({ seed: 4242 });
    const root = await startGame(test);
    for (let i = 0; i < 400 && !test.session.view.get()?.over; i += 1) {
      for (const key of ["ArrowLeft", "ArrowDown", "ArrowRight", "ArrowUp"]) await press(key);
    }
    expect(test.session.view.get()?.over).toBe(true);
    const sheet = root.querySelector("[data-result]") as HTMLElement;
    expect(sheet).toBeTruthy();
    const score = test.session.view.get()?.state.score ?? 0;
    expect(sheet.querySelector("[data-result-score]")?.textContent).toBe(
      score.toLocaleString("en-US"),
    );
    await click(button(root, "Share result"));
    expect(test.shares).toHaveLength(1);
    expect(test.shares[0]?.text).toContain(`${score} points`);
    expect(test.shares[0]?.text).not.toMatch(/https?:/);
    await click(button(root, "Play again"));
    expect(root.querySelector("[data-result]")).toBeNull();
    expect(test.session.view.get()?.state.swipes).toBe(0);
    expect(test.services.save.get().gamesPlayed).toBe(1);
  });
});

describe("daily board in the app", () => {
  it("plays through once, banks the score and then refuses a second attempt", async () => {
    const test = createTestEnv();
    await seenIntro(test);
    const root = await open(test);
    await go(test.router, "daily");
    expect(root.querySelector("[data-daily-date]")?.textContent).toBe("2026-12-13");
    await click(button(root, "Play today's board"));
    expect(screenOf(root)).toBe("game");
    expect(root.querySelector(".tt-game-title")?.textContent).toContain("Daily Tide 2026-12-13");
    expect((root.querySelector("[aria-label^='Undo']") as HTMLButtonElement).disabled).toBe(true);
    for (let i = 0; i < 400 && !test.session.view.get()?.over; i += 1) {
      for (const key of ["ArrowLeft", "ArrowDown", "ArrowRight", "ArrowUp"]) await press(key);
    }
    const score = test.session.view.get()?.state.score ?? 0;
    expect(test.services.save.get().daily["2026-12-13"]).toBe(score);
    await click(button(root, "Daily Tide"));
    expect(screenOf(root)).toBe("daily");
    expect(root.querySelector("[data-daily-status='done']")?.textContent).toContain(String(score));
    expect((button(root, "Played today") as HTMLButtonElement).disabled).toBe(true);
    expect(root.querySelector("[data-streak='current']")?.textContent).toBe("1");
    expect(test.session.open("daily", true)).toBe("done");
  });
});
