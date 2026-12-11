import {
  BOARD_THEMES,
  CHAPTER_UNLOCK_STARS,
  CHAPTERS,
  chapterUnlocked,
  MAX_STARS,
  PIECE_SETS,
  PUZZLES,
  totalStars,
  type Unlock,
} from "@web-games/chess-core";
import { createMemoryAdapter } from "@web-games/kit";
import { afterEach, describe, expect, it } from "vitest";
import { createServices } from "../../src/services";
import { selectChapters, selectCosmetics, selectStatistics } from "../../src/state/selectors";
import { createTestEnv, mountApp, removeAnimate } from "../helpers/env";
import { SECONDS_PER_PUZZLE, solvePuzzle } from "./solve";

afterEach(() => {
  document.body.replaceChildren();
  removeAnimate();
});

const NOW = new Date(2026, 11, 10, 12, 0, 0);

interface Step {
  id: string;
  chapter: number;
  stars: number;
  improved: boolean;
  unlocks: Unlock[];
  before: number;
  after: number;
}

const playCampaign = async () => {
  const adapter = createMemoryAdapter();
  const services = createServices({ adapter, clock: () => NOW, delayMs: 0 });
  await services.start();
  const steps: Step[] = [];
  for (const puzzle of PUZZLES) {
    const before = totalStars(services.state.save.get().puzzles);
    expect(chapterUnlocked(puzzle.chapter, before), `${puzzle.id} is open`).toBe(true);
    const attempt = await solvePuzzle(puzzle);
    const finish = services.state.finishPuzzle(puzzle.id, attempt);
    steps.push({
      id: puzzle.id,
      chapter: puzzle.chapter,
      stars: finish.stars,
      improved: finish.improved,
      unlocks: [...finish.newUnlocks],
      before,
      after: totalStars(services.state.save.get().puzzles),
    });
  }
  await services.store.flush();
  return { adapter, services, steps };
};

const campaign = playCampaign();

describe("campaign playthrough (real puzzle sessions and services, zero hints)", () => {
  it("solves all 60 puzzles in order for 180 stars", async () => {
    const { services, steps } = await campaign;
    expect(steps).toHaveLength(60);
    expect(steps.map((step) => step.id)).toEqual(PUZZLES.map((puzzle) => puzzle.id));
    expect(steps.every((step) => step.stars === 3 && step.improved)).toBe(true);
    const save = services.state.save.get();
    expect(Object.keys(save.puzzles)).toHaveLength(60);
    expect(totalStars(save.puzzles)).toBe(180);
    expect(MAX_STARS).toBe(180);
    expect(Object.values(save.puzzles).every((result) => result.attempts === 1)).toBe(true);
  });

  it("unlocks chapters 2, 3 and 4 exactly at 24, 60 and 105 stars", async () => {
    const { steps } = await campaign;
    const chapterUnlocks = steps
      .filter((step) => step.unlocks.some((unlock) => unlock.kind === "chapter"))
      .map((step) => [
        step.id,
        step.unlocks.filter((unlock) => unlock.kind === "chapter").map((unlock) => unlock.id),
        step.before,
        step.after,
      ]);
    expect(chapterUnlocks).toEqual([
      [PUZZLES[7]?.id, ["2"], 21, 24],
      [PUZZLES[19]?.id, ["3"], 57, 60],
      [PUZZLES[34]?.id, ["4"], 102, 105],
    ]);
    expect(CHAPTERS.map((chapter) => CHAPTER_UNLOCK_STARS[chapter.id])).toEqual([0, 24, 60, 105]);
  });

  it("unlocks every cosmetic on the puzzle that crosses its threshold, and never twice", async () => {
    const { steps } = await campaign;
    const model = [
      ...BOARD_THEMES.map((theme) => ({ kind: "board", id: theme.id, stars: theme.stars })),
      ...PIECE_SETS.map((set) => ({ kind: "pieces", id: set.id, stars: set.stars })),
    ].filter((cosmetic) => cosmetic.stars > 0);
    expect(model.map((cosmetic) => cosmetic.stars).sort((a, b) => a - b)).toEqual([
      12, 24, 36, 48, 72, 96,
    ]);
    for (const cosmetic of model) {
      const hits = steps.filter((step) =>
        step.unlocks.some((unlock) => unlock.kind === cosmetic.kind && unlock.id === cosmetic.id),
      );
      expect(hits, cosmetic.id).toHaveLength(1);
      const index = steps.indexOf(hits[0] as Step);
      expect(index + 1, cosmetic.id).toBe(Math.ceil(cosmetic.stars / 3));
    }
  });

  it("ends with everything unlocked and Glass selectable", async () => {
    const { services } = await campaign;
    const save = services.state.save.get();
    expect(save.unlocked.chapters).toEqual([1, 2, 3, 4]);
    expect(save.unlocked.boards).toHaveLength(5);
    expect(save.unlocked.pieces).toHaveLength(5);
    expect(selectChapters(save).every((view) => view.unlocked && view.solved === 15)).toBe(true);
    expect(selectCosmetics(save).pieces.every((view) => view.unlocked)).toBe(true);
    services.state.patchSettings({ pieceSet: "glass", boardTheme: "midnight-study" });
    expect(services.state.save.get().settings).toMatchObject({
      pieceSet: "glass",
      boardTheme: "midnight-study",
    });
  });

  it("survives a save and load round trip", async () => {
    const { adapter, services } = await campaign;
    await services.store.flush();
    const before = structuredClone(services.state.save.get());
    const reopened = createServices({ adapter, clock: () => NOW, delayMs: 0 });
    await reopened.start();
    expect(reopened.state.save.get()).toEqual(before);
    expect(totalStars(reopened.state.save.get().puzzles)).toBe(180);
  });

  it("reports matching statistics", async () => {
    const { services } = await campaign;
    const stats = selectStatistics(services.state.save.get(), services.today());
    expect(stats).toMatchObject({ totalStars: 180, maxStars: 180, dailiesSolved: 0 });
    expect(stats.chapters.map((chapter) => [chapter.id, chapter.solved, chapter.stars])).toEqual([
      [1, 15, 45],
      [2, 15, 45],
      [3, 15, 45],
      [4, 15, 45],
    ]);
    expect(Object.keys(stats.bestTimes)).toHaveLength(60);
    expect(Object.values(stats.bestTimes).every((seconds) => seconds === SECONDS_PER_PUZZLE)).toBe(
      true,
    );
    expect(stats.rating.rating).toBe(800);
  });

  it("shows the same numbers on the Statistics screen", async () => {
    const { services } = await campaign;
    const saved = structuredClone(services.state.save.get());
    const test = await createTestEnv({ save: () => saved, route: { name: "stats" } });
    const app = await mountApp(test.env);
    expect(
      app.container.querySelector("[data-total-stars]")?.getAttribute("data-total-stars"),
    ).toBe("180");
    expect(app.container.textContent).toContain("180 of 180 stars");
    for (const chapter of CHAPTERS) {
      expect(app.container.querySelector(`[data-chapter="${chapter.id}"]`)?.textContent).toContain(
        "15 solved, 45 stars",
      );
    }
    app.unmount();
  });
});

describe("replays and hints", () => {
  it("scores 3, 2 and 1 stars for 0, 1 and 2 hints or a shown solution, and keeps the best", async () => {
    const services = createServices({
      adapter: createMemoryAdapter(),
      clock: () => NOW,
      delayMs: 0,
    });
    await services.start();
    const [first, second, third] = PUZZLES;
    if (first === undefined || second === undefined || third === undefined) throw new Error("data");
    const hinted = services.state.finishPuzzle(first.id, await solvePuzzle(first, { hints: 1 }));
    expect(hinted).toMatchObject({ stars: 2, improved: true });
    const twice = services.state.finishPuzzle(second.id, await solvePuzzle(second, { hints: 2 }));
    expect(twice.stars).toBe(1);
    const shown = services.state.finishPuzzle(
      third.id,
      await solvePuzzle(third, { showSolution: true }),
    );
    expect(shown.stars).toBe(1);
    const retry = services.state.finishPuzzle(first.id, await solvePuzzle(first));
    expect(retry).toMatchObject({ stars: 3, improved: true });
    const worse = services.state.finishPuzzle(first.id, await solvePuzzle(first, { hints: 2 }));
    expect(worse).toMatchObject({ stars: 3, improved: false });
    expect(services.state.save.get().puzzles[first.id]?.attempts).toBe(3);
    expect(totalStars(services.state.save.get().puzzles)).toBe(3 + 1 + 1);
  });
});
