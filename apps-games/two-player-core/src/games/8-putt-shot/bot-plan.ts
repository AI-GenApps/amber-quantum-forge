import type { Rng } from "@web-games/kit";
import { createHeuristicBot } from "../../bot/heuristic";
import type { Bot, BotLevel } from "../../bot/types";
import type { Point } from "../../input/geometry";
import type { Shot } from "./types";

/** One candidate shot, flown by the core's own flight, with the score the bot gives it. */
export interface Rated {
  readonly shot: Shot;
  readonly score: number;
  /** True when the flown shot drops in the cup. */
  readonly holed: boolean;
  /** Where the flown shot ends. */
  readonly end: Point;
}

/** A planned shot and where the bot expects its ball to end. */
export interface Planned {
  readonly shot: Shot;
  readonly predicted: Point;
}

export const range = (min: number, max: number, steps: number): readonly number[] =>
  Array.from({ length: steps }, (_, i) =>
    steps === 1 ? (min + max) / 2 : min + ((max - min) * i) / (steps - 1),
  );

export const rate = (shots: readonly Shot[], flyShot: (shot: Shot) => Rated): Rated[] =>
  shots.map(flyShot).sort((a, b) => b.score - a.score);

interface Pool {
  readonly shots: readonly Shot[];
  readonly scores: ReadonlyMap<Shot, number>;
}

/**
 * Chooses among the best rated shots with the heuristic scorer: the easy bot draws a random one
 * from the top ten `random` of the time, the others take the best.
 */
export const createChooser = (random: number): Bot<Pool, Shot> =>
  createHeuristicBot<Pool, Shot>(
    {
      candidates: (pool) => pool.shots,
      score: (pool, shot) => pool.scores.get(shot) ?? Number.NEGATIVE_INFINITY,
    },
    { 1: { noise: 0, random }, 2: { noise: 0, random: 0 }, 3: { noise: 0, random: 0 } },
  );

export const choose = (
  chooser: Bot<Pool, Shot>,
  ranked: readonly Rated[],
  level: BotLevel,
  rng: Rng,
): Shot => {
  const top = ranked.slice(0, level === 1 ? 10 : 1);
  const scores = new Map(top.map((r) => [r.shot, r.score] as const));
  return chooser.pick({ shots: top.map((r) => r.shot), scores }, rng, level);
};

/** Score for a flown shot: dropping in beats everything, leaving the course is worst. */
export const HOLED_SCORE = 1000;
export const OUT_SCORE = -500;

/** A bell-shaped number in -1..1 (three uniform draws). */
export const bell = (rng: Rng): number => (rng.next() + rng.next() + rng.next()) / 1.5 - 1;

/**
 * Among a regular grid of rated shots, the one that holes with the most holing neighbours (a shot
 * with room for error), or else the best scoring one. The grid must not be empty.
 */
export const mostRobust = (grid: readonly (readonly Rated[])[]): Rated => {
  const value = (i: number, j: number): number => {
    const cell = grid[i]?.[j] as Rated;
    let near = 0;
    for (const di of [-1, 0, 1]) {
      for (const dj of [-1, 0, 1]) {
        if ((di !== 0 || dj !== 0) && grid[i + di]?.[j + dj]?.holed) near += 1;
      }
    }
    return cell.score + (cell.holed ? near : 0);
  };
  let best = { i: 0, j: 0, value: Number.NEGATIVE_INFINITY };
  grid.forEach((row, i) => {
    row.forEach((_, j) => {
      const v = value(i, j);
      if (v > best.value) best = { i, j, value: v };
    });
  });
  return grid[best.i]?.[best.j] as Rated;
};
