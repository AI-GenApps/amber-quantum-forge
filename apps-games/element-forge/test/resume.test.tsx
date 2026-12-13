import { afterEach, describe, expect, it } from "vitest";
import {
  byText,
  click,
  createTestEnv,
  KEY_OF,
  type Mounted,
  mountApp,
  press,
  resetDom,
  shownTiles,
} from "./helpers/env";
import { SEED, untilOver } from "./helpers/play";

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

describe("save and resume after a reload", () => {
  it("brings back the same board, score, moves and undos", async () => {
    const first = createTestEnv();
    mounted = await mountApp(first.env);
    let root = mounted.container;
    await click(byText(root, "button", "Skip"));
    await click(byText(root, "button", "New game"));
    for (const move of untilOver(SEED).slice(0, 14)) await press(KEY_OF[move] as string);
    await click(byText(root, "button", "Undo"));
    const tiles = shownTiles(root);
    const score = stat(root, "Score");
    const moves = stat(root, "Moves");
    expect(moves).toBe("13");
    await first.env.store.flush();
    mounted.unmount();
    resetDom();

    // A new environment over the same storage is what a reload gives.
    const second = createTestEnv({ adapter: first.adapter });
    mounted = await mountApp(second.env);
    root = mounted.container;
    expect(root.querySelector('[role="dialog"]')).toBeNull();
    const resume = byText(root, "button", "Continue game");
    expect(resume.textContent).toContain(`${score} points, ${moves} moves`);
    await click(resume);
    expect(shownTiles(root)).toEqual(tiles);
    expect(stat(root, "Score")).toBe(score);
    expect(stat(root, "Moves")).toBe(moves);
    expect(byText(root, "button", "Undo").textContent).toContain("2 left");
    // The resumed game goes on, and undo still works on it.
    await press(KEY_OF[untilOver(SEED)[13] as number] as string);
    expect(stat(root, "Moves")).toBe("14");
    await click(byText(root, "button", "Undo"));
    expect(stat(root, "Moves")).toBe("13");
    expect(byText(root, "button", "Undo").textContent).toContain("1 left");
  });

  it("asks before replacing a game in progress and counts it as played", async () => {
    const test = createTestEnv();
    mounted = await mountApp(test.env);
    const root = mounted.container;
    await click(byText(root, "button", "Skip"));
    await click(byText(root, "button", "New game"));
    for (const move of untilOver(SEED).slice(0, 3)) await press(KEY_OF[move] as string);
    await click(root.querySelector('[aria-label="Back"]'));
    expect(byText(root, "button", "Continue game")).toBeTruthy();
    await click(byText(root, "button", "New game"));
    expect(root.querySelector('[role="dialog"]')?.textContent).toContain("Start a new game?");
    await click(byText(root, "button", "End it and start new"));
    expect(test.env.store.get().profile.games).toBe(1);
    expect(stat(root, "Moves")).toBe("0");
  });

  it("starts fresh when the stored save is damaged", async () => {
    const test = createTestEnv();
    await test.adapter.set("element-forge.app", "{{{ not json");
    mounted = await mountApp(test.env);
    const root = mounted.container;
    expect(root.querySelector("h1")?.textContent).toBe("Element Forge");
    expect(root.textContent).not.toContain("Continue game");
    expect(root.querySelector('[role="dialog"]')?.textContent).toContain("Welcome to the forge");
  });

  it("shows the introduction once", async () => {
    const first = createTestEnv();
    mounted = await mountApp(first.env);
    const dialog = mounted.container.querySelector('[role="dialog"]');
    expect(dialog?.textContent).toContain("Step 1 of 3");
    await click(byText(mounted.container, "button", "Next"));
    expect(mounted.container.querySelector('[role="dialog"]')?.textContent).toContain(
      "Step 2 of 3",
    );
    await click(byText(mounted.container, "button", "Next"));
    await click(byText(mounted.container, "button", "Start forging"));
    expect(mounted.container.querySelector('[role="dialog"]')).toBeNull();
    await first.env.store.flush();
    mounted.unmount();
    resetDom();
    const second = createTestEnv({ adapter: first.adapter });
    mounted = await mountApp(second.env);
    expect(mounted.container.querySelector('[role="dialog"]')).toBeNull();
  });
});
