import { PUZZLES, puzzleStars, starsFor, totalStars } from "@web-games/chess-core";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { pieceAt, tapMove } from "./helpers/board";
import {
  byText,
  click,
  createTestEnv,
  flush,
  type Mounted,
  mountApp,
  removeAnimate,
} from "./helpers/env";
import { clickTool, saveOf } from "./helpers/play";
import { moveText, solveBySolution, solved, withStars, wrongMoveFor } from "./helpers/puzzles";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
});

const open = async (id: string, stars = 0) => {
  const test = await createTestEnv({
    save: stars > 0 ? withStars(stars) : undefined,
    route: { name: "puzzle", params: { id } },
  });
  mounted = await mountApp(test.env);
  await flush();
  return { test, root: mounted.container };
};

describe("authored solutions", () => {
  it("has sixty puzzles", () => {
    expect(PUZZLES).toHaveLength(60);
  });

  for (const puzzle of PUZZLES) {
    it(`solves ${puzzle.id} with the authored line and three stars`, async () => {
      const { test, root } = await open(puzzle.id);
      await solveBySolution(root, puzzle);
      expect(solved(root)).toBe(true);
      expect(puzzleStars(saveOf(test).puzzles, puzzle.id)).toBe(3);
      mounted?.unmount();
      mounted = null;
    });
  }
});

describe("wrong moves and hints", () => {
  const puzzle = PUZZLES[0];
  if (puzzle === undefined) throw new Error("no puzzles");

  it("slides a wrong move back without a star penalty", async () => {
    const { test, root } = await open(puzzle.id);
    const wrong = wrongMoveFor(puzzle);
    expect(wrong).not.toBeNull();
    if (wrong === null) return;
    const [from, to] = moveText(wrong);
    const before = pieceAt(root, from);
    await tapMove(root, from, to);
    expect(root.querySelector('[data-puzzle-message="wrong"]')).not.toBeNull();
    expect(pieceAt(root, from)).toBe(before);
    expect(pieceAt(root, to)).not.toBe(before);
    expect(solved(root)).toBe(false);
    await solveBySolution(root, puzzle);
    expect(solved(root)).toBe(true);
    expect(puzzleStars(saveOf(test).puzzles, puzzle.id)).toBe(3);
    expect(saveOf(test).puzzles[puzzle.id]?.wrongMoves).toBe(1);
  });

  it("reduces stars with each hint and shows the arrow on the second", async () => {
    const { test, root } = await open(puzzle.id);
    const label = (): string =>
      root.querySelector(".ch-banner [aria-label]")?.getAttribute("aria-label") ?? "";
    expect(label()).toMatch(/3 stars/);
    await clickTool(root, "hint");
    expect(label()).toMatch(/2 stars/);
    expect(root.querySelector("[data-hint-square]")).not.toBeNull();
    expect(root.querySelector("[data-hint-arrow]")).toBeNull();
    await clickTool(root, "hint");
    expect(label()).toMatch(/1 stars/);
    expect(root.querySelector("[data-hint-arrow]")).not.toBeNull();
    await solveBySolution(root, puzzle);
    expect(puzzleStars(saveOf(test).puzzles, puzzle.id)).toBe(starsFor(2));
  });

  it("keeps the best result across attempts", async () => {
    const { test, root } = await open(puzzle.id);
    await clickTool(root, "hint");
    await solveBySolution(root, puzzle);
    expect(puzzleStars(saveOf(test).puzzles, puzzle.id)).toBe(2);
    await test.env.services.store.flush();
    mounted?.unmount();
    const clean = await createTestEnv({
      adapter: test.adapter,
      route: { name: "puzzle", params: { id: puzzle.id } },
    });
    mounted = await mountApp(clean.env);
    await solveBySolution(mounted.container, puzzle);
    expect(puzzleStars(saveOf(clean).puzzles, puzzle.id)).toBe(3);
    await clean.env.services.store.flush();
    mounted.unmount();
    const worse = await createTestEnv({
      adapter: test.adapter,
      route: { name: "puzzle", params: { id: puzzle.id } },
    });
    mounted = await mountApp(worse.env);
    await clickTool(mounted.container, "hint");
    await clickTool(mounted.container, "hint");
    await solveBySolution(mounted.container, puzzle);
    expect(puzzleStars(saveOf(worse).puzzles, puzzle.id)).toBe(3);
    expect(mounted.container.querySelector(".ch-solved")?.textContent).toMatch(/keep your best/);
  });

  it("shows the solution for one star and never lowers stars", async () => {
    const { test, root } = await open(puzzle.id, 3);
    await click(root.querySelector('[data-tool="solution"]'));
    await flush(10);
    expect(solved(root)).toBe(true);
    expect(puzzleStars(saveOf(test).puzzles, puzzle.id)).toBe(3);
    expect(root.querySelector(".ch-solved")?.textContent).toMatch(/keep your best/);
  });
});

describe("chapters", () => {
  const openChapters = async (stars: number) => {
    const test = await createTestEnv({
      save: (base) => withStars(stars)(base),
      route: { name: "chapters" },
    });
    mounted = await mountApp(test.env);
    await flush();
    return { test, root: mounted.container };
  };
  const locked = (root: ParentNode, chapter: number): string | null =>
    root.querySelector(`[data-chapter="${chapter}"]`)?.getAttribute("data-locked") ?? null;

  for (const [stars, expected] of [
    [0, ["false", "true", "true", "true"]],
    [23, ["false", "true", "true", "true"]],
    [24, ["false", "false", "true", "true"]],
    [59, ["false", "false", "true", "true"]],
    [60, ["false", "false", "false", "true"]],
    [104, ["false", "false", "false", "true"]],
    [105, ["false", "false", "false", "false"]],
  ] as const) {
    it(`locks chapters correctly with ${stars} stars`, async () => {
      const { test, root } = await openChapters(stars);
      expect([1, 2, 3, 4].map((chapter) => locked(root, chapter))).toEqual(expected);
      expect(totalStars(saveOf(test).puzzles)).toBe(stars);
    });
  }
});

describe("unlock celebration", () => {
  it("celebrates a new chapter once", async () => {
    const puzzle = PUZZLES[7];
    if (puzzle === undefined) throw new Error("missing puzzle");
    const test = await createTestEnv({
      save: withStars(21),
      route: { name: "puzzle", params: { id: puzzle.id } },
    });
    mounted = await mountApp(test.env);
    const root = mounted.container;
    await solveBySolution(root, puzzle);
    expect(solved(root)).toBe(true);
    expect(document.querySelector("[data-unlock-list]")?.textContent).toMatch(/Chapter unlocked/);
    expect(saveOf(test).unlocked.chapters).toContain(2);
    await click(byText(document, ".wg-sheet button", "Continue"));
    expect(document.querySelector("[data-unlock-list]")).toBeNull();
    await act(() => test.router.replace("puzzle", { id: puzzle.id }));
    await flush();
    await solveBySolution(root, puzzle);
    expect(solved(root)).toBe(true);
    expect(document.querySelector("[data-unlock-list]")).toBeNull();
  });
});
