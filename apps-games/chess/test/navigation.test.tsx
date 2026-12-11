import { PUZZLES } from "@web-games/chess-core";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import {
  byText,
  click,
  createTestEnv,
  flush,
  type Mounted,
  mountApp,
  removeAnimate,
  type TestEnv,
  type TestEnvOptions,
} from "./helpers/env";
import { clickTool } from "./helpers/play";
import { solveBySolution, withStars } from "./helpers/puzzles";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
});

const home = async (save?: TestEnvOptions["save"]) => {
  const test = await createTestEnv({
    save: save ?? ((base) => ({ ...base, onboardingDone: true })),
  });
  mounted = await mountApp(test.env);
  await flush();
  return { test, root: mounted.container };
};

const back = async (test: TestEnv): Promise<void> => {
  await act(() => test.lifecycle.pressBack());
  await flush();
};

const screen = (root: ParentNode): string | null =>
  root.querySelector("[data-screen]")?.getAttribute("data-screen") ?? null;

const sheetOpen = (): boolean => document.querySelector(".wg-sheet") !== null;

const startPass = async (root: HTMLElement): Promise<void> => {
  await click(byText(root, "button", "Pass and play"));
  await click(byText(root, "button", "Start game"));
};

describe("android back", () => {
  it("pops screens one at a time down to home", async () => {
    const { test, root } = await home();
    await click(byText(root, "button", "Settings"));
    expect(screen(root)).toBe("settings");
    await back(test);
    expect(screen(root)).toBe("home");
  });

  it("asks before leaving from home, and can be cancelled", async () => {
    const { test, root } = await home();
    await back(test);
    expect(sheetOpen()).toBe(true);
    expect(document.querySelector(".wg-sheet")?.textContent).toMatch(/Leave Chess/);
    expect(test.exits).toHaveLength(0);
    await back(test);
    expect(sheetOpen()).toBe(false);
    expect(screen(root)).toBe("home");
    await back(test);
    await click(byText(document, ".wg-sheet button", "Leave"));
    expect(test.exits).toHaveLength(1);
  });

  it("closes the top sheet first, then pops the screen", async () => {
    const { test, root } = await home();
    await startPass(root);
    expect(screen(root)).toBe("game");
    await click(root.querySelector('button[aria-label="Menu"]'));
    expect(sheetOpen()).toBe(true);
    await back(test);
    expect(sheetOpen()).toBe(false);
    expect(screen(root)).toBe("game");
    await clickTool(root, "resign");
    expect(document.querySelector(".wg-sheet")?.textContent).toMatch(/Resign/);
    await back(test);
    expect(sheetOpen()).toBe(false);
    expect(screen(root)).toBe("game");
    await back(test);
    expect(screen(root)).toBe("setup");
    await back(test);
    expect(screen(root)).toBe("home");
    expect(sheetOpen()).toBe(false);
  });

  it("stacks sheets so back closes only the newest", async () => {
    const { test, root } = await home();
    await startPass(root);
    await click(root.querySelector('button[aria-label="Menu"]'));
    await click(byText(document, ".wg-sheet button", "Restart game"));
    expect(document.querySelector(".wg-sheet")?.textContent).toMatch(/Restart this game/);
    await back(test);
    expect(screen(root)).toBe("game");
  });

  it("closes the unlock sheet with back and does not repeat it", async () => {
    const puzzle = PUZZLES[7];
    if (puzzle === undefined) throw new Error("missing puzzle");
    const test = await createTestEnv({
      save: withStars(21),
      route: { name: "puzzle", params: { id: puzzle.id } },
    });
    mounted = await mountApp(test.env);
    await solveBySolution(mounted.container, puzzle);
    expect(document.querySelector("[data-unlock-list]")).not.toBeNull();
    await back(test);
    expect(document.querySelector("[data-unlock-list]")).toBeNull();
    expect(screen(mounted.container)).toBe("puzzle");
    await click(byText(mounted.container, "button", "Next puzzle"));
    expect(document.querySelector("[data-unlock-list]")).toBeNull();
  });

  it("returns from deep screens through the back button", async () => {
    const { root } = await home();
    await click(byText(root, "button", "Puzzles"));
    await click(root.querySelector('[data-chapter="1"]'));
    await click(root.querySelector("[data-puzzle]"));
    expect(screen(root)).toBe("puzzle");
    for (const expected of ["puzzleList", "chapters", "home"]) {
      await click(root.querySelector('button[aria-label="Back"]'));
      expect(screen(root)).toBe(expected);
    }
  });

  it("saves the game when the app is paused", async () => {
    const { test, root } = await home();
    await startPass(root);
    test.lifecycle.pause();
    await flush();
    expect(test.env.services.state.save.get().game).not.toBeNull();
    expect(await test.adapter.get("chess.save")).toContain('"game"');
  });
});
