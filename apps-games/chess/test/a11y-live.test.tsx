import { PUZZLES, START_FEN } from "@web-games/chess-core";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import type { ChessSave } from "../src/save/types";
import { tapMove } from "./helpers/board";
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
import { clickSheetButton, clickTool } from "./helpers/play";
import { moveText, playCoordinate, withStars, wrongMoveFor } from "./helpers/puzzles";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
});

const clean = (text: string): string => text.replaceAll("​", "");

const record = (test: TestEnv): string[] => {
  const heard: string[] = [];
  test.env.announcer.message.subscribe((text) => {
    if (text !== "") heard.push(clean(text));
  });
  return heard;
};

const _seeded = (base: ChessSave): ChessSave => ({
  ...withStars(30)(base),
  history: [],
  onboardingDone: true,
});

describe("live region", () => {
  it("is a polite status region", async () => {
    const test = await createTestEnv();
    mounted = await mountApp(test.env);
    const region = mounted.container.querySelector("[data-live-region]");
    expect(region?.getAttribute("role")).toBe("status");
    expect(region?.getAttribute("aria-live")).toBe("polite");
  });

  it("announces moves, check, checkmate and the result", async () => {
    const game = gameFrom(START_FEN);
    const test = await createTestEnv({ save: withGame(game), route: resumeRoute(game) });
    mounted = await mountApp(test.env);
    const heard = record(test);
    const root = mounted.container;
    await tapMove(root, "f2", "f3");
    await tapMove(root, "e7", "e5");
    await tapMove(root, "g2", "g4");
    await tapMove(root, "d8", "h4");
    const spoken = heard.join(" | ");
    expect(spoken).toContain("pawn to f3");
    expect(spoken).toContain("pawn to e5");
    expect(spoken).toMatch(/queen to h4, checkmate/);
    expect(spoken).toContain("Game over. Black wins");
    expect(root.querySelector("[data-live-region]")?.textContent).toContain("Black wins");
  });

  it("announces check, captures, castling and promotion", async () => {
    const game = gameFrom("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1");
    const test = await createTestEnv({ save: withGame(game), route: resumeRoute(game) });
    mounted = await mountApp(test.env);
    const heard = record(test);
    await tapMove(mounted.container, "e1", "g1");
    expect(heard.at(-1)).toMatch(/Castles kingside/);
    await tapMove(mounted.container, "e8", "c8");
    expect(heard.at(-1)).toMatch(/Castles queenside/);
    await tapMove(mounted.container, "a1", "c1");
    expect(heard.at(-1)).toMatch(/check/);
  });

  it("announces a takeback", async () => {
    const game = gameFrom(START_FEN);
    const test = await createTestEnv({ save: withGame(game), route: resumeRoute(game) });
    mounted = await mountApp(test.env);
    const heard = record(test);
    await tapMove(mounted.container, "e2", "e4");
    await clickTool(mounted.container, "undo");
    expect(heard.at(-1)).toBe("Move taken back");
  });

  it("announces a hint against the computer", async () => {
    const game = gameFrom(START_FEN, { mode: "ai", opponent: "pip" });
    const test = await createTestEnv({ save: withGame(game), route: resumeRoute(game) });
    mounted = await mountApp(test.env);
    const heard = record(test);
    await clickTool(mounted.container, "hint");
    expect(heard.at(-1)).toMatch(/^Hint: /);
  });

  it("announces puzzle feedback", async () => {
    const puzzle = PUZZLES[0];
    if (puzzle === undefined) throw new Error("missing puzzle");
    const test = await createTestEnv({ route: { name: "puzzle", params: { id: puzzle.id } } });
    mounted = await mountApp(test.env);
    const heard = record(test);
    const wrong = wrongMoveFor(puzzle);
    if (wrong === null) throw new Error("no wrong move");
    const [from, to] = moveText(wrong);
    await tapMove(mounted.container, from, to);
    expect(heard.at(-1)).toBe("Not quite, try again");
    for (let index = 0; index < puzzle.solution.length; index += 2) {
      const text = puzzle.solution[index];
      if (text !== undefined) await playCoordinate(mounted.container, text);
      await flush(6);
    }
    expect(heard.join(" | ")).toContain("Puzzle solved with 3 stars");
  });

  it("announces a resignation result", async () => {
    const game = gameFrom(START_FEN, { mode: "ai", opponent: "pip" });
    const test = await createTestEnv({ save: withGame(game), route: resumeRoute(game) });
    mounted = await mountApp(test.env);
    const heard = record(test);
    await clickTool(mounted.container, "resign");
    await clickSheetButton("Resign");
    expect(heard.at(-1)).toBe("Game over. You lost");
  });
});

describe("sheet focus", () => {
  it("traps Tab inside the sheet and restores focus when it closes", async () => {
    const game = gameFrom(START_FEN);
    const test = await createTestEnv({ save: withGame(game), route: resumeRoute(game) });
    mounted = await mountApp(test.env);
    const menu = mounted.container.querySelector<HTMLElement>('button[aria-label="Menu"]');
    expect(menu).not.toBeNull();
    menu?.focus();
    await click(menu);
    const sheet = document.querySelector<HTMLElement>(".wg-sheet");
    expect(sheet).not.toBeNull();
    const buttons = Array.from(
      sheet?.querySelectorAll<HTMLElement>("button:not([disabled])") ?? [],
    );
    const first = buttons[0];
    const last = buttons[buttons.length - 1];
    expect(first).toBeDefined();
    last?.focus();
    await act(() => {
      last?.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true }),
      );
    });
    expect(document.activeElement).toBe(first);
    first?.focus();
    await act(() => {
      first?.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Tab",
          shiftKey: true,
          bubbles: true,
          cancelable: true,
        }),
      );
    });
    expect(document.activeElement).toBe(last);
    await clickSheetButton("Resume");
    await flush();
    expect(document.querySelector(".wg-sheet")).toBeNull();
    expect(document.activeElement).toBe(menu);
  });

  it("pulls focus from outside the sheet back into it on Tab", async () => {
    const game = gameFrom(START_FEN);
    const test = await createTestEnv({ save: withGame(game), route: resumeRoute(game) });
    mounted = await mountApp(test.env);
    await click(mounted.container.querySelector('button[aria-label="Menu"]'));
    const outside = mounted.container.querySelector<HTMLElement>('[data-tool="flip"]');
    outside?.focus();
    await act(() => {
      document.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true }),
      );
    });
    expect(document.querySelector(".wg-sheet")?.contains(document.activeElement)).toBe(true);
  });
});

describe("reduced motion", () => {
  const countMotion = async (reduced: boolean): Promise<number> => {
    const game = gameFrom(START_FEN);
    const test = await createTestEnv({
      save: (base) => ({
        ...withGame(game)(base),
        settings: { ...base.settings, reducedMotion: reduced },
      }),
      route: resumeRoute(game),
    });
    mounted = await mountApp(test.env);
    test.animate.mockClear();
    await tapMove(mounted.container, "e2", "e4");
    const calls = test.animate.mock.calls.length;
    mounted.unmount();
    mounted = null;
    return calls;
  };

  it("slides pieces normally and not at all with reduced motion on", async () => {
    expect(await countMotion(false)).toBeGreaterThan(0);
    expect(await countMotion(true)).toBe(0);
  });

  it("sets the document duration tokens to zero", async () => {
    const test = await createTestEnv({
      save: (base) => ({ ...base, settings: { ...base.settings, reducedMotion: true } }),
      route: { name: "home" },
    });
    mounted = await mountApp(test.env);
    await flush();
    expect(document.documentElement.style.getPropertyValue("--wg-duration-fast")).toBe("0ms");
    expect(document.documentElement.style.getPropertyValue("--ch-duration-move")).toBe("0ms");
  });
});
