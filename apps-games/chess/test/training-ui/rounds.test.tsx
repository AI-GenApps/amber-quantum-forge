import { PROGRESSIVE_STEPS } from "@web-games/chess-core";
import { afterEach, describe, expect, it } from "vitest";
import { defaultTraining } from "../../src/save/training-types";
import { applyTool, countPlaced, emptyBoard, paletteFor } from "../../src/training/board-edit";
import {
  dateKey,
  liveStreak,
  localDateOf,
  recordClassic,
  recordDaily,
  recordProgressive,
} from "../../src/training/progress";
import { qaSeedFrom } from "../../src/training/qaSeed";
import { classicRound, dailyRound, progressiveRound, retryOf } from "../../src/training/rounds";
import { SEED, useSeed } from "./helpers";

afterEach(() => useSeed(null));

const day = (text: string) => {
  const date = localDateOf(text.replaceAll("-", ""));
  if (date === null) throw new Error("bad date");
  return date;
};

describe("palette and board editing", () => {
  it("offers six pieces per colour and places, replaces, erases and clears", () => {
    expect(paletteFor(0)).toHaveLength(6);
    expect(paletteFor(1)).toHaveLength(6);
    expect(new Set([...paletteFor(0), ...paletteFor(1)]).size).toBe(12);
    const white = paletteFor(0)[0] as number;
    const black = paletteFor(1)[2] as number;
    let board = applyTool(emptyBoard(), 12, { kind: "piece", piece: white });
    expect(board[12]).toBe(white);
    expect(countPlaced(board)).toBe(1);
    board = applyTool(board, 12, { kind: "piece", piece: black });
    expect(board[12]).toBe(black);
    board = applyTool(board, 12, { kind: "erase" });
    expect(countPlaced(board)).toBe(0);
    expect(applyTool(board, 99, { kind: "piece", piece: white })).toBe(board);
  });
});

describe("rounds", () => {
  it("reads the QA seed only from the address and fixes the sequence", () => {
    expect(qaSeedFrom("?tseed=42")).toBe(42);
    expect(qaSeedFrom("?a=1&tseed=9")).toBe(9);
    expect(qaSeedFrom("?tseed=x")).toBeNull();
    useSeed(SEED);
    expect(classicRound("easy", 0).position.seed).toBe(SEED);
    expect(classicRound("easy", 1).position.seed).toBe(SEED + 1);
    expect(classicRound("easy", 0).position.fen).toBe(classicRound("easy", 0).position.fen);
  });

  it("deals tier, step and date positions and never scores a replay twice", () => {
    const classic = classicRound("hard", 0);
    expect(classic.position.pieces).toBeGreaterThanOrEqual(11);
    expect(classic.position.pieces).toBeLessThanOrEqual(16);
    const step = progressiveRound({ step: 4, lowStreak: 0, rounds: 0, highestStep: 4 }, 0);
    expect(step.position.pieces).toBe(PROGRESSIVE_STEPS[4]?.pieces);
    expect(step.step).toBe(4);
    const daily = dailyRound("20261210", true);
    expect(daily.position.fen).toBe(dailyRound("20261210", true).position.fen);
    expect(retryOf(daily).scored).toBe(false);
    expect(retryOf(step).scored).toBe(false);
    expect(retryOf(classic).scored).toBe(true);
  });
});

describe("saving results", () => {
  it("keeps the best Classic accuracy per tier", () => {
    let training = defaultTraining();
    let done = recordClassic(training, "easy", 60);
    expect(done.newBest).toBe(true);
    training = done.training;
    done = recordClassic(training, "easy", 40);
    expect(done.newBest).toBe(false);
    expect(done.training.classicBest.easy).toBe(60);
    done = recordClassic(training, "easy", 80);
    expect(done.training.classicBest.easy).toBe(80);
    expect(done.previousBest).toBe(60);
  });

  it("moves Progressive up at 90, holds in between and drops after two poor rounds", () => {
    let training = defaultTraining();
    let done = recordProgressive(training, 95);
    expect(done.move).toBe("up");
    expect(done.training.progressive).toEqual({ step: 1, best: 1, lowStreak: 0 });
    training = done.training;
    done = recordProgressive(training, 75);
    expect(done.move).toBe("stay");
    expect(done.training.progressive.step).toBe(1);
    training = recordProgressive(training, 20).training;
    expect(training.progressive.lowStreak).toBe(1);
    done = recordProgressive(training, 20);
    expect(done.move).toBe("down");
    expect(done.training.progressive.step).toBe(0);
    expect(done.training.progressive.best).toBe(1);
  });

  it("counts the first Daily attempt, queues it, builds the streak and ignores replays", () => {
    const first = recordDaily(defaultTraining(), {
      date: day("2026-12-09"),
      accuracy: 70,
      durationMs: 41_000,
      placement: "8/8/8/8/8/8/8/K7",
    });
    expect(first.scored).toBe(true);
    expect(first.streak).toBe(1);
    expect(first.training.daily.pendingSubmissions).toEqual([
      expect.objectContaining({ date: "20261209", durationMs: 41_000 }),
    ]);
    const second = recordDaily(first.training, {
      date: day("2026-12-10"),
      accuracy: 90,
      durationMs: 30_000,
      placement: "8/8/8/8/8/8/8/K7",
    });
    expect(second.streak).toBe(2);
    expect(second.training.daily.results["20261210"]).toEqual({ accuracy: 90, durationMs: 30_000 });
    const replay = recordDaily(second.training, {
      date: day("2026-12-10"),
      accuracy: 100,
      durationMs: 9_000,
      placement: "8/8/8/8/8/8/8/K7",
    });
    expect(replay.scored).toBe(false);
    expect(replay.training).toBe(second.training);
    const gap = recordDaily(second.training, {
      date: day("2026-12-13"),
      accuracy: 50,
      durationMs: 1_000,
      placement: "8/8/8/8/8/8/8/K7",
    });
    expect(gap.streak).toBe(1);
  });

  it("shows a streak only while it is alive", () => {
    const { training } = recordDaily(defaultTraining(), {
      date: day("2026-12-09"),
      accuracy: 70,
      durationMs: 1000,
      placement: "8/8/8/8/8/8/8/K7",
    });
    expect(liveStreak(training.daily, day("2026-12-09"))).toBe(1);
    expect(liveStreak(training.daily, day("2026-12-10"))).toBe(1);
    expect(liveStreak(training.daily, day("2026-12-11"))).toBe(0);
    expect(dateKey(day("2026-12-09"))).toBe("20261209");
  });
});
