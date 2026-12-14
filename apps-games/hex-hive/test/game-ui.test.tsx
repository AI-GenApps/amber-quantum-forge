import { legalMoves, tierName } from "@web-games/hex-hive-core";
import { afterEach, describe, expect, it } from "vitest";
import {
  byText,
  click,
  keyOf,
  makeEnv,
  mount,
  press,
  settle,
  skipOnboarding,
  swipe,
  unmount,
} from "./helpers/env";
import { live, playOut, playUntilWin } from "./helpers/play";

let current: ReturnType<typeof makeEnv> | null = null;
afterEach(() => {
  if (current) unmount(current);
  current = null;
});

const openGame = async (seeds: number[] = [4242]) => {
  const test = makeEnv({ seeds });
  skipOnboarding(test.adapter);
  current = test;
  await mount(test);
  await click(byText(test.host, "New game"));
  expect(test.host.querySelector("[data-screen='game']")).not.toBeNull();
  return test;
};

const moves = (test: ReturnType<typeof makeEnv>): number =>
  test.env.session.state.get()?.history.present.moves ?? -1;
const firstLegal = (test: ReturnType<typeof makeEnv>): number =>
  legalMoves(live(test.env.session).history.present)[0] ?? 0;

describe("game screen", () => {
  it("shows the board, the status and a labelled tile for every tile", async () => {
    const test = await openGame();
    const board = test.host.querySelector("[data-testid='board']");
    expect(board?.getAttribute("role")).toBe("group");
    expect(board?.getAttribute("aria-label")).toMatch(/Q W E A S D/);
    const tiles = test.host.querySelectorAll(".hh-tile[role='img']");
    expect(tiles).toHaveLength(3);
    for (const tile of tiles) {
      const tier = Number(tile.getAttribute("data-tier"));
      expect(tile.getAttribute("aria-label")).toContain(tierName(tier));
      expect(tile.getAttribute("aria-label")).toMatch(/row \d, position \d/);
    }
    expect(test.host.querySelector(".hh-hud")?.textContent).toMatch(/Score\s*0/);
  });

  it("moves with the keyboard and announces the move", async () => {
    const test = await openGame();
    await press(keyOf(firstLegal(test)));
    expect(moves(test)).toBe(1);
    const live = test.host.querySelector("[data-live-region]");
    expect(live?.textContent).toMatch(/Slid .*Score \d+/);
    expect(test.host.querySelectorAll(".hh-tile[role='img']").length).toBeGreaterThanOrEqual(3);
  });

  it("moves with a swipe in each of the six directions", async () => {
    const test = await openGame();
    let made = 0;
    for (const direction of [0, 1, 2, 3, 4, 5]) {
      const legal = legalMoves(live(test.env.session).history.present);
      if (!legal.includes(direction as 0)) continue;
      await swipe(test.host, direction);
      made += 1;
      expect(moves(test)).toBe(made);
      expect(test.env.session.state.get()?.history.moves.at(-1)).toBe(direction);
    }
    expect(made).toBeGreaterThan(0);
  });

  it("ignores a tap and a swipe that is too short", async () => {
    const test = await openGame();
    const board = test.host.querySelector<HTMLElement>("[data-testid='board']") as HTMLElement;
    board.dispatchEvent(
      new PointerEvent("pointerdown", { clientX: 10, clientY: 10, pointerId: 2, bubbles: true }),
    );
    board.dispatchEvent(
      new PointerEvent("pointerup", { clientX: 14, clientY: 12, pointerId: 2, bubbles: true }),
    );
    expect(moves(test)).toBe(0);
  });

  it("undoes with the button, counting down the undos, and with the key", async () => {
    const test = await openGame();
    const undo = () => test.host.querySelector<HTMLButtonElement>(".hh-undo") as HTMLButtonElement;
    expect(undo().disabled).toBe(true);
    expect(test.host.querySelector(".hh-bee--idle")).toBeTruthy();
    expect(undo().textContent).toContain("Undo (3)");
    await press(keyOf(firstLegal(test)));
    expect(undo().disabled).toBe(false);
    await click(undo());
    expect(moves(test)).toBe(0);
    expect(undo().textContent).toContain("Undo (2)");
    await press(keyOf(firstLegal(test)));
    await press("z");
    expect(moves(test)).toBe(0);
    expect(undo().textContent).toContain("Undo (1)");
  });

  it("shows six direction buttons when the setting is on", async () => {
    const test = await openGame();
    expect(test.host.querySelector(".hh-pad")).toBeNull();
    await test.env.settings.set({ directionPad: true });
    await settle();
    const buttons = test.host.querySelectorAll<HTMLButtonElement>(".hh-pad button");
    expect(buttons).toHaveLength(6);
    expect(Array.from(buttons).map((b) => b.getAttribute("aria-label"))).toContain(
      "Slide north-west (Q)",
    );
    const before = moves(test);
    const direction = firstLegal(test);
    const target = Array.from(buttons).find((b) =>
      b.getAttribute("aria-label")?.endsWith(`(${keyOf(direction).toUpperCase()})`),
    );
    await click(target ?? null);
    expect(moves(test)).toBe(before + 1);
  });

  it("opens the menu and goes home, keeping the game for Continue", async () => {
    const test = await openGame();
    await press(keyOf(firstLegal(test)));
    await click(test.host.querySelector("button[aria-label='Game menu']"));
    expect(test.host.querySelector("[role='dialog']")).not.toBeNull();
    // Keys do nothing while the menu is open.
    const before = moves(test);
    await press(keyOf(firstLegal(test)));
    expect(moves(test)).toBe(before);
    await click(byText(test.host, "Save and go home"));
    expect(test.host.querySelector("[data-screen='home']")).not.toBeNull();
    expect(byText(test.host, "Continue")?.textContent).toMatch(/Classic hive, 1 moves/);
    await click(byText(test.host, "Continue"));
    expect(moves(test)).toBe(1);
  });

  it("asks before replacing a game in progress", async () => {
    const test = await openGame();
    await press(keyOf(firstLegal(test)));
    await click(test.host.querySelector("button[aria-label='Game menu']"));
    await click(byText(test.host, "New game"));
    expect(test.host.querySelector("[role='dialog']")?.textContent).toContain("Start a new game?");
    await click(byText(test.host, "Start new game"));
    expect(moves(test)).toBe(0);
  });

  it("ends with a result sheet that shares and offers another game", async () => {
    const shared: string[] = [];
    const test = makeEnv({
      seeds: [9, 10],
      share: async (content) => {
        shared.push(content.text ?? "");
        return { path: "navigator", ok: true, cancelled: false };
      },
    });
    skipOnboarding(test.adapter);
    current = test;
    await mount(test);
    await click(byText(test.host, "New game"));
    const { act } = await import("preact/test-utils");
    await act(async () => {
      playOut(test.env.session);
    });
    await settle();
    const dialog = test.host.querySelector("[role='dialog']");
    expect(dialog?.textContent).toContain("The hive is full");
    expect(dialog?.querySelector(".hh-bee--encouraging")).toBeTruthy();
    expect(dialog?.textContent).toMatch(/points in \d+ moves/);
    await click(byText(test.host, "Share"));
    expect(shared[0]).toMatch(/^Hex Hive: [\d,]+ points, top tile .*\(tier \d+\), \d+ moves\./);
    await click(byText(test.host, "Play again"));
    expect(test.host.querySelector("[role='dialog']")).toBeNull();
    expect(moves(test)).toBe(0);
    expect(test.env.profile.get().save.gamesPlayed).toBe(1);
  });

  it("copies the result when there is no share sheet and says so", async () => {
    const test = makeEnv({
      seeds: [11],
      share: async () => ({ path: "clipboard", ok: true, cancelled: false }),
    });
    skipOnboarding(test.adapter);
    current = test;
    await mount(test);
    await click(byText(test.host, "New game"));
    const { act } = await import("preact/test-utils");
    await act(async () => {
      playOut(test.env.session);
    });
    await settle();
    await click(byText(test.host, "Share"));
    expect(test.host.querySelector(".wg-toast")?.textContent).toBe(
      "Result copied to the clipboard",
    );
  });

  it("celebrates the Queen once with a sheet and lets play go on", async () => {
    const test = await openGame([2]);
    const { act } = await import("preact/test-utils");
    await act(async () => {
      expect(playUntilWin(test.env.session)).toBe(true);
    });
    await settle();
    const dialog = test.host.querySelector("[role='dialog']");
    expect(dialog?.textContent).toContain("You made the Queen");
    expect(dialog?.querySelector(".hh-bee--crowned")).toBeTruthy();
    expect(test.env.session.state.get()?.won).toBe(true);
    await click(byText(test.host, "Keep playing"));
    expect(test.host.querySelector("[role='dialog']")).toBeNull();
    const before = moves(test);
    await press(keyOf(firstLegal(test)));
    expect(moves(test)).toBe(before + 1);
    expect(test.env.session.state.get()?.winPending).toBe(false);
  });

  it("plays under full motion (animations running) without errors", async () => {
    const test = makeEnv({ seeds: [4242], systemReducedMotion: () => false });
    skipOnboarding(test.adapter);
    current = test;
    await mount(test);
    await click(byText(test.host, "New game"));
    expect(test.env.motion.reduced).toBe(false);
    for (let i = 0; i < 12; i += 1) await press(keyOf(firstLegal(test)));
    expect(moves(test)).toBe(12);
    expect(document.documentElement.dataset.motion).toBe("full");
  });
});
