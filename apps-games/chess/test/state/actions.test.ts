import type { PuzzleResult } from "@web-games/chess-core";
import {
  addDays,
  BLACK,
  type Color,
  createGame,
  type Game,
  historySans,
  type LocalDate,
  PUZZLES,
  WHITE,
} from "@web-games/chess-core";
import { describe, expect, it } from "vitest";
import { defaultSave } from "../../src/save/schema";
import type { ChessSave } from "../../src/save/types";
import {
  completeOnboarding,
  finishDaily,
  finishGame,
  finishPuzzle,
  patchSettings,
  refreshOnOpen,
  setGameInProgress,
} from "../../src/state/actions";

const TODAY: LocalDate = { year: 2026, month: 12, day: 10 };

const shortGame = (): Game => {
  const game = createGame();
  for (const san of ["f3", "e5", "g4", "Qh4#"]) game.play(san);
  return game;
};

const base = {
  opponent: "odette" as const,
  playerColor: WHITE as Color,
  hintsUsed: 0,
  takebacks: 0,
  today: TODAY,
};

describe("finishGame", () => {
  it("rates a clean game against the AI and records stats and history", () => {
    const game = shortGame();
    const out = finishGame(defaultSave(), { ...base, game, result: "0-1" });
    expect(out.rated).toBe(true);
    expect(out.ratingDelta).toBeLessThan(0);
    expect(out.save.rating.rating).toBe(800 + (out.ratingDelta ?? 0));
    expect(out.save.rating.ratedGames).toBe(1);
    expect(out.save.stats.byOpponent.odette).toEqual({ wins: 0, draws: 0, losses: 1 });
    expect(out.save.stats.longestGame).toBe(2);
    expect(out.save.history).toHaveLength(1);
    expect(out.record?.id).toBe("2026-12-10-1");
    expect(out.record?.ratingChange).toBe(out.ratingDelta);
    expect(historySans(out.record as NonNullable<typeof out.record>)).toEqual([
      "f3",
      "e5",
      "g4",
      "Qh4#",
    ]);
    expect(out.save.game).toBeNull();
  });

  it("pays a win against the opponent rating and tracks the peak", () => {
    const out = finishGame(defaultSave(), {
      ...base,
      game: shortGame(),
      result: "0-1",
      playerColor: BLACK,
      opponent: "cordelia",
    });
    expect(out.ratingDelta).toBe(32);
    expect(out.save.rating).toEqual({ rating: 832, ratedGames: 1, peak: 832 });
    expect(out.save.stats.fastestWin).toBe(2);
  });

  it.each([
    ["a hint", { hintsUsed: 1 }],
    ["a takeback", { takebacks: 1 }],
    ["pass-and-play", { opponent: null }],
  ])("never changes the rating after %s", (_label, over) => {
    const out = finishGame(defaultSave(), { ...base, game: shortGame(), result: "0-1", ...over });
    expect(out.rated).toBe(false);
    expect(out.ratingDelta).toBeNull();
    expect(out.save.rating).toEqual(defaultSave().rating);
    expect(out.record?.rated).toBe(false);
  });

  it("still counts a casual AI game in the win/draw/loss record", () => {
    const out = finishGame(defaultSave(), {
      ...base,
      game: shortGame(),
      result: "1-0",
      hintsUsed: 2,
    });
    expect(out.save.stats.byOpponent.odette.wins).toBe(1);
  });

  it("counts pass-and-play separately", () => {
    const out = finishGame(defaultSave(), {
      ...base,
      game: shortGame(),
      result: "0-1",
      opponent: null,
    });
    expect(out.save.stats.passGames).toBe(1);
    expect(out.record?.opponent).toBe("pass");
  });

  it("treats a resignation as a loss", () => {
    const game = createGame();
    game.play("e4");
    game.play("e5");
    const out = finishGame(defaultSave(), { ...base, game, result: "0-1" });
    expect(out.save.stats.byOpponent.odette.losses).toBe(1);
    expect(out.save.rating.rating).toBeLessThan(800);
    expect(out.record?.result).toBe("0-1");
  });

  it("draws score half a point", () => {
    const out = finishGame(defaultSave(), {
      ...base,
      game: shortGame(),
      result: "1/2-1/2",
      opponent: "ravi",
    });
    expect(out.ratingDelta).toBeGreaterThan(0);
    expect(out.save.stats.byOpponent.ravi.draws).toBe(1);
  });

  it("ignores an unfinished game and clears nothing", () => {
    const save = setGameInProgress(defaultSave(), null);
    const out = finishGame(save, { ...base, game: createGame(), result: "*" });
    expect(out.save).toBe(save);
    expect(out.record).toBeNull();
  });

  it("clears the game in progress and caps history at 30", () => {
    let save: ChessSave = {
      ...defaultSave(),
      game: {
        mode: "ai",
        opponent: "pip",
        playerColor: 0,
        initialFen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
        moves: [],
        hintsUsed: 0,
        takebacks: 0,
        seed: 1,
        startedOn: "2026-12-10",
        clock: null,
        faceToFace: false,
      },
    };
    for (let index = 0; index < 32; index++) {
      save = finishGame(save, { ...base, game: shortGame(), result: "0-1" }).save;
    }
    expect(save.game).toBeNull();
    expect(save.history).toHaveLength(30);
    expect(save.history[0]?.id).toBe("2026-12-10-32");
    expect(new Set(save.history.map((entry) => entry.id)).size).toBe(30);
  });
});

const attempt = (hints: number, seconds = 30) => ({
  solved: true,
  hints,
  shownSolution: false,
  seconds,
  wrongMoves: 0,
});

const withStars = (stars: number): ChessSave => {
  const puzzles: Record<string, PuzzleResult> = {};
  let left = stars;
  for (const puzzle of PUZZLES) {
    const give = Math.min(3, left);
    if (give > 0)
      puzzles[puzzle.id] = {
        stars: give as 1 | 2 | 3,
        bestSeconds: 10,
        attempts: 1,
        wrongMoves: 0,
      };
    left -= give;
  }
  return { ...defaultSave(), puzzles };
};

describe("finishPuzzle", () => {
  it("awards stars, keeps the best and reports improvement", () => {
    let out = finishPuzzle(defaultSave(), "c1-01", attempt(2));
    expect(out.stars).toBe(1);
    expect(out.improved).toBe(true);
    out = finishPuzzle(out.save, "c1-01", attempt(0));
    expect(out.stars).toBe(3);
    out = finishPuzzle(out.save, "c1-01", attempt(1));
    expect(out.stars).toBe(3);
    expect(out.improved).toBe(false);
  });

  it("reports the chapter and cosmetic unlocks reached by the new stars", () => {
    const out = finishPuzzle(withStars(23), "c2-15", attempt(0));
    expect(out.stars).toBe(3);
    const ids = out.newUnlocks.map((unlock) => `${unlock.kind}:${unlock.id}`);
    expect(ids).toEqual(["chapter:2", "pieces:boxwood-rosewood"]);
    expect(out.save.unlocked.chapters).toEqual([1, 2]);
    expect(out.save.unlocked.pieces).toEqual([
      "royale",
      "club",
      "tournament-hall",
      "midnight-arena",
      "paper-edition",
      "ivory-ebony",
      "boxwood-rosewood",
    ]);
    expect(finishPuzzle(out.save, "c2-15", attempt(0)).newUnlocks).toEqual([]);
  });

  it("does not unlock one star short of a threshold", () => {
    const out = finishPuzzle(withStars(22), "c2-14", attempt(2));
    expect(out.newUnlocks.map((unlock) => unlock.id)).toEqual([]);
    expect(out.save.unlocked.chapters).toEqual([1]);
  });

  it("never lets daily or archive solves add to the star total", () => {
    const out = finishDaily(defaultSave(), TODAY, TODAY, {
      hints: 0,
      shownSolution: false,
      seconds: 20,
    });
    expect(out.save.puzzles).toEqual({});
    expect(out.save.unlocked).toEqual(defaultSave().unlocked);
  });
});

describe("finishDaily", () => {
  const solve = { hints: 0, shownSolution: false, seconds: 33 };

  it("extends the streak for today and keeps archive solves out of it", () => {
    let out = finishDaily(defaultSave(), TODAY, addDays(TODAY, -2), solve);
    expect(out.outcome.kind).toBe("archive");
    expect(out.save.daily.streak.current).toBe(0);
    out = finishDaily(out.save, TODAY, TODAY, solve);
    expect(out.outcome.kind).toBe("daily");
    expect(out.save.daily.streak.current).toBe(1);
    expect(Object.keys(out.save.daily.results)).toHaveLength(2);
  });

  it("rejects dates outside the archive window", () => {
    const save = defaultSave();
    const out = finishDaily(save, TODAY, addDays(TODAY, -40), solve);
    expect(out.outcome.kind).toBeNull();
    expect(out.save.daily).toEqual(save.daily);
  });
});

describe("settings and flags", () => {
  it("patches settings and refuses a locked theme", () => {
    const save = patchSettings(defaultSave(), {
      sound: false,
      boardTheme: "midnight-study",
      autoQueen: true,
    });
    expect(save.settings.sound).toBe(false);
    expect(save.settings.autoQueen).toBe(true);
    expect(save.settings.boardTheme).toBe("shatranj");
    const open = patchSettings(withStars(40), { boardTheme: "slate-brass" });
    expect(open.settings.boardTheme).toBe("slate-brass");
  });

  it("completes onboarding once and stores a game in progress", () => {
    const save = completeOnboarding(defaultSave());
    expect(save.onboardingDone).toBe(true);
    expect(completeOnboarding(save)).toBe(save);
    expect(setGameInProgress(save, null).game).toBeNull();
  });

  it("grants the weekly freeze when the app opens", () => {
    const save = refreshOnOpen(defaultSave(), TODAY);
    expect(save.daily.streak.freezes).toBe(1);
    expect(refreshOnOpen(save, TODAY)).toBe(save);
  });
});
