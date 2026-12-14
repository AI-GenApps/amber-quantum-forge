import type { Rng } from "@web-games/kit";
import type { Bot } from "../../bot/types";
import { fittingPlacements, type Knowledge, knowledgeOf, neighbours } from "./knowledge";
import { chooseFleet } from "./placement";
import { randomFleet } from "./ships";
import { type FleetHuntAction, type FleetHuntView, GRID } from "./types";

/** Easy fires beside a loose hit this often. */
export const EASY_FOLLOW_CHANCE = 0.5;
/** Medium fires anywhere this often (a mistake). */
export const MEDIUM_RANDOM_CHANCE = 0.05;
/** Weight of a placement through each loose hit, against 1 for any other placement. */
export const HIT_WEIGHT = 30;

const fire = (cell: number): FleetHuntAction => ({ kind: "fire", cell });

/** Open cells touching a loose hit. */
const beside = (k: Knowledge): number[] => {
  const near = new Set<number>();
  for (const hit of k.loose)
    for (const cell of neighbours(hit)) if (!k.fired.has(cell)) near.add(cell);
  return [...near];
};

const cellAt = (row: number, col: number): number | null =>
  row >= 0 && col >= 0 && row < GRID && col < GRID ? row * GRID + col : null;

/** Once two loose hits line up, the open cells at both ends of each run. */
const alongLine = (k: Knowledge): number[] => {
  const loose = new Set(k.loose);
  const isLoose = (cell: number | null): cell is number => cell !== null && loose.has(cell);
  const ends = new Set<number>();
  for (const [dr, dc] of [
    [0, 1],
    [1, 0],
  ] as const) {
    for (const start of k.loose) {
      const row = Math.floor(start / GRID);
      const col = start % GRID;
      if (isLoose(cellAt(row - dr, col - dc))) continue;
      let length = 1;
      while (isLoose(cellAt(row + dr * length, col + dc * length))) length += 1;
      if (length < 2) continue;
      for (const end of [
        cellAt(row - dr, col - dc),
        cellAt(row + dr * length, col + dc * length),
      ]) {
        if (end !== null && !k.fired.has(end)) ends.add(end);
      }
    }
  }
  return [...ends];
};

const easyShot = (k: Knowledge, rng: Rng): number => {
  if (k.loose.length > 0 && rng.chance(EASY_FOLLOW_CHANCE)) {
    const near = beside(k);
    if (near.length > 0) return rng.pick(near);
  }
  return rng.pick(k.open);
};

const mediumShot = (k: Knowledge, rng: Rng): number => {
  if (rng.chance(MEDIUM_RANDOM_CHANCE)) return rng.pick(k.open);
  if (k.loose.length > 0) {
    const targets = alongLine(k);
    if (targets.length > 0) return rng.pick(targets);
    const near = beside(k);
    if (near.length > 0) return rng.pick(near);
  }
  const checker = k.open.filter((cell) => (Math.floor(cell / GRID) + (cell % GRID)) % 2 === 0);
  return rng.pick(checker.length > 0 ? checker : k.open);
};

/** Counts, for every open cell, the weighted placements of the ships still afloat that cover it. */
export const probabilityMap = (k: Knowledge): number[] => {
  const counts = new Array<number>(GRID * GRID).fill(0);
  for (const length of k.afloat) {
    for (const { cells, covered } of fittingPlacements(k, length)) {
      const weight = covered === 0 ? 1 : HIT_WEIGHT * covered;
      for (const cell of cells)
        if (!k.fired.has(cell)) counts[cell] = (counts[cell] as number) + weight;
    }
  }
  return counts;
};

const hardShot = (k: Knowledge, rng: Rng): number => {
  const counts = probabilityMap(k);
  const best = Math.max(...k.open.map((cell) => counts[cell] as number));
  if (best <= 0) return rng.pick(k.open);
  return rng.pick(k.open.filter((cell) => counts[cell] === best));
};

/**
 * Bot class H, written against the `Bot` interface (there is no perfect information to search).
 * It reads only its own view: its fleet, its shots with their answers and the ships it has sunk.
 * Placement is a random valid fleet (hard prefers apart ships on the rim and in the middle); shots
 * go through the same `fire` action a tap on "Fire" produces.
 */
export const fleetHuntBot: Bot<FleetHuntView, FleetHuntAction | null> = {
  pick(view, rng, level) {
    if (view.winner !== null || view.turn !== view.you) return null;
    if (view.phase === "placement") {
      return { kind: "fleet", ships: level === 3 ? chooseFleet(rng) : randomFleet(rng) };
    }
    const k = knowledgeOf(view);
    if (k.open.length === 0) throw new Error("fleet hunt bot: every cell was already fired at");
    if (level === 1) return fire(easyShot(k, rng));
    return fire(level === 2 ? mediumShot(k, rng) : hardShot(k, rng));
  },
};
