import type { PuzzleResult } from "@web-games/chess-core";
import {
  addDays,
  createGame,
  dailyPuzzle,
  formatDate,
  type LocalDate,
  PUZZLES,
  WHITE,
} from "@web-games/chess-core";
import { createMemoryAdapter } from "@web-games/kit";
import { describe, expect, it, vi } from "vitest";
import { defaultSave } from "../../src/save/schema";
import { createChessStore } from "../../src/save/store";
import type { ChessSave } from "../../src/save/types";
import { createChessState } from "../../src/state/chess-state";
import {
  selectArchive,
  selectChapterPuzzles,
  selectChapters,
  selectCosmetics,
  selectDaily,
  selectNextUnlock,
  selectRating,
  selectStatistics,
  selectTotalStars,
} from "../../src/state/selectors";
import { createSignal, derive } from "../../src/state/signal";

const TODAY: LocalDate = { year: 2026, month: 12, day: 10 };

const starred = (count: number): ChessSave => {
  const puzzles: Record<string, PuzzleResult> = {};
  let left = count;
  for (const puzzle of PUZZLES) {
    const give = Math.min(3, left);
    if (give > 0)
      puzzles[puzzle.id] = {
        stars: give as 1 | 2 | 3,
        bestSeconds: 21,
        attempts: 2,
        wrongMoves: 1,
      };
    left -= give;
  }
  return { ...defaultSave(), puzzles };
};

describe("signal", () => {
  it("notifies only on change and stops after unsubscribe", () => {
    const signal = createSignal(1);
    const seen: number[] = [];
    const off = signal.subscribe((value) => seen.push(value));
    signal.set(1);
    signal.set(2);
    off();
    signal.set(3);
    expect(seen).toEqual([2]);
    expect(signal.get()).toBe(3);
  });

  it("derives a value that follows its source", () => {
    const source = createSignal({ n: 2 });
    const doubled = derive(source, (value) => value.n * 2);
    source.set({ n: 5 });
    expect(doubled.get()).toBe(10);
  });
});

describe("chapter and star selectors", () => {
  it("lists four chapters with lock state and the missing stars", () => {
    const views = selectChapters(starred(30));
    expect(views.map((view) => view.unlocked)).toEqual([true, true, false, false]);
    expect(views[1]?.missingStars).toBe(0);
    expect(views[2]?.missingStars).toBe(30);
    expect(views[0]).toMatchObject({ stars: 30, maxStars: 45, total: 15, solved: 10 });
    expect(selectTotalStars(starred(30))).toBe(30);
  });

  it("shows the puzzles of a chapter with their stars and times", () => {
    const list = selectChapterPuzzles(starred(4), 1);
    expect(list).toHaveLength(15);
    expect(list[0]).toMatchObject({ stars: 3, bestSeconds: 21, attempts: 2 });
    expect(list[1]).toMatchObject({ stars: 1 });
    expect(list[2]).toMatchObject({ stars: 0, bestSeconds: null, attempts: 0 });
  });

  it("names the next unlock and flags unlocked and selected cosmetics", () => {
    expect(selectNextUnlock(defaultSave())).toMatchObject({ id: "felt-parchment", remaining: 12 });
    const save = {
      ...starred(12),
      unlocked: {
        chapters: [1],
        boards: ["walnut-ivory", "felt-parchment"],
        pieces: ["ivory-ebony"],
      },
    };
    const cosmetics = selectCosmetics({
      ...save,
      settings: { ...save.settings, boardTheme: "felt-parchment" },
    });
    expect(cosmetics.boards.map((theme) => theme.unlocked)).toEqual([
      false,
      false,
      false,
      false,
      false,
      true,
      true,
      false,
      false,
    ]);
    expect(cosmetics.boards.find((theme) => theme.selected)?.id).toBe("felt-parchment");
    expect(cosmetics.pieces.filter((set) => set.unlocked)).toHaveLength(1);
  });

  it("reports the rating with its current K", () => {
    expect(selectRating(defaultSave())).toEqual({ rating: 800, peak: 800, ratedGames: 0, k: 32 });
    const later = { ...defaultSave(), rating: { rating: 900, ratedGames: 20, peak: 950 } };
    expect(selectRating(later).k).toBe(20);
  });
});

describe("daily selectors", () => {
  const solved: ChessSave = {
    ...defaultSave(),
    daily: {
      streak: {
        current: 3,
        longest: 5,
        lastDay: "2026-12-10",
        freezes: 1,
        freezeWeek: 1,
        medallions: [3],
      },
      results: {
        "2026-12-10": { stars: 3, seconds: 40, kind: "daily" },
        "2026-12-08": { stars: 1, seconds: 90, kind: "archive" },
      },
    },
  };

  it("describes today's puzzle, streak and medallions", () => {
    const view = selectDaily(solved, TODAY);
    expect(view.key).toBe("2026-12-10");
    expect(view.solved).toBe(true);
    expect(view.streak).toBe(3);
    expect(view.longest).toBe(5);
    expect(view.variant).toEqual(dailyPuzzle(TODAY));
    expect(view.medallions.filter((medallion) => medallion.earned).map((m) => m.days)).toEqual([3]);
    expect(view.nextMedallion).toBe(7);
    expect(selectDaily(defaultSave(), TODAY)).toMatchObject({
      solved: false,
      streak: 0,
      result: null,
    });
  });

  it("lists the 30 archive dates with their results", () => {
    const archive = selectArchive(solved, TODAY);
    expect(archive).toHaveLength(30);
    expect(archive[0]?.key).toBe(formatDate(addDays(TODAY, -1)));
    expect(archive.find((entry) => entry.key === "2026-12-08")?.result?.stars).toBe(1);
    expect(archive.filter((entry) => entry.result !== null)).toHaveLength(1);
  });

  it("builds the statistics view", () => {
    const save: ChessSave = { ...solved, puzzles: starred(10).puzzles };
    const view = selectStatistics(save, TODAY);
    expect(view.totalStars).toBe(10);
    expect(view.maxStars).toBe(180);
    expect(view.dailiesSolved).toBe(1);
    expect(view.archiveSolved).toBe(1);
    expect(view.currentStreak).toBe(3);
    expect(view.longestStreak).toBe(5);
    expect(view.chapters[0]).toMatchObject({ id: 1, solved: 4, stars: 10 });
    expect(view.bestTimes["c1-01"]).toBe(21);
    expect(view.rating.rating).toBe(800);
  });
});

describe("chess state over a store", () => {
  const setup = async () => {
    const adapter = createMemoryAdapter();
    const store = createChessStore(adapter, { delayMs: 10 });
    await store.load();
    return { adapter, store, state: createChessState(store, () => TODAY) };
  };

  it("applies actions through the store and mirrors them in the signal", async () => {
    const { store, state } = await setup();
    const seen = vi.fn();
    state.save.subscribe(seen);
    const puzzle = state.finishPuzzle("c1-01", {
      solved: true,
      hints: 0,
      shownSolution: false,
      seconds: 14,
      wrongMoves: 0,
    });
    expect(puzzle.stars).toBe(3);
    expect(store.get().puzzles["c1-01"]?.stars).toBe(3);
    expect(state.save.get()).toBe(store.get());
    expect(seen).toHaveBeenCalled();
    expect(state.chapters()[0]?.stars).toBe(3);
  });

  it("finishes a daily on today's date and exposes the daily view", async () => {
    const { state } = await setup();
    state.refreshOnOpen();
    const finish = state.finishDaily(TODAY, { hints: 1, shownSolution: false, seconds: 50 });
    expect(finish.outcome.kind).toBe("daily");
    expect(state.daily()).toMatchObject({ solved: true, streak: 1 });
    expect(state.archive()).toHaveLength(30);
    expect(state.statistics().dailiesSolved).toBe(1);
  });

  it("finishes a game, patches settings and completes onboarding", async () => {
    const { state, store } = await setup();
    const game = createGame();
    for (const san of ["f3", "e5", "g4", "Qh4#"]) game.play(san);
    const finish = state.finishGame({
      game,
      result: "0-1",
      opponent: "ravi",
      playerColor: WHITE,
      hintsUsed: 0,
      takebacks: 0,
    });
    expect(finish.rated).toBe(true);
    expect(store.get().history).toHaveLength(1);
    state.patchSettings({ haptics: false });
    state.completeOnboarding();
    state.setGame(null);
    expect(store.get().settings.haptics).toBe(false);
    expect(store.get().onboardingDone).toBe(true);
    await store.flush();
  });
});
