import type { Rng } from "@web-games/kit";
import { controlValue } from "./chains";
import { LINE_BOXES } from "./geometry";
import {
  captures,
  cloneSim,
  completes,
  drawOn,
  openLines,
  type Sim,
  safe,
  takeAll,
  undrawn,
} from "./sim";
import { solveLines } from "./solve";

/** Safe lines the parity look-ahead tries per decision, and random games it plays for each. */
export const SAFE_CANDIDATES = 10;
export const SAFE_ROLLOUTS = 4;

/** Value of a position with no safe line left, for the seat to move; 0 while safe lines remain. */
const settledValue = (sim: Sim): number => (safe(sim).length > 0 ? 0 : controlValue(sim));

/**
 * The double-deal: with one free box A waiting beside a box B that has two sides, drawing B's far
 * line (not the line between them) leaves both boxes on one line. The rival takes them with a single
 * stroke and must then move. Returns that far line, or null when the shape is not there.
 */
export const doubleDealLine = (sim: Sim): number | null => {
  const free = captures(sim);
  if (free.length !== 1) return null;
  const between = free[0] as number;
  for (const a of LINE_BOXES[between] ?? []) {
    if (sim.sides[a] !== 3) continue;
    for (const b of LINE_BOXES[between] ?? []) {
      if (b === a || sim.sides[b] !== 2) continue;
      const far = openLines(sim, b).find((line) => line !== between);
      if (far === undefined) continue;
      const beyond = (LINE_BOXES[far] ?? []).filter((box) => box !== b);
      if (beyond.every((box) => (sim.sides[box] ?? 0) < 2)) return far;
    }
  }
  return null;
};

/** Takes boxes; hands the last two over when keeping control is worth more than they are. */
const pickCapture = (sim: Sim, rng: Rng): number => {
  const free = captures(sim);
  const far = doubleDealLine(sim);
  if (far !== null) {
    const after = cloneSim(sim);
    drawOn(after, free[0] as number);
    takeAll(after);
    // Take: 2 boxes and then I must move. Hand over: -2 and the rival must move.
    if (safe(after).length === 0 && controlValue(after) < -2) return far;
  }
  const double = free.filter((line) => completes(sim, line) === 2);
  return rng.pick(double.length > 0 ? double : free);
};

/** No safe line: open the component that costs least once the rival's best reply is counted. */
const pickOpening = (sim: Sim, rng: Rng): number => {
  const options = undrawn(sim).map((line) => {
    const after = cloneSim(sim);
    drawOn(after, line);
    const given = takeAll(after);
    const rest = settledValue(after);
    const rival = given >= 3 ? Math.max(given + rest, given - 4 - rest) : given + rest;
    return { line, value: -rival };
  });
  const best = Math.max(...options.map((option) => option.value));
  return rng.pick(options.filter((option) => option.value === best)).line;
};

/** Plays safe lines at random until none is left; returns how many were played. */
const exhaustSafe = (sim: Sim, rng: Rng): number => {
  let played = 0;
  for (let open = safe(sim); open.length > 0; open = safe(sim)) {
    drawOn(sim, rng.pick(open));
    played += 1;
  }
  return played;
};

/** Safe phase: aim to be the seat that is not forced to open the first long chain. */
const pickSafe = (sim: Sim, rng: Rng): number => {
  const open = safe(sim);
  const pool = open.length > SAFE_CANDIDATES ? rng.shuffle(open).slice(0, SAFE_CANDIDATES) : open;
  const options = pool.map((line) => {
    let total = 0;
    for (let round = 0; round < SAFE_ROLLOUTS; round += 1) {
      const after = cloneSim(sim);
      drawOn(after, line);
      const played = exhaustSafe(after, rng);
      const value = controlValue(after);
      // After `played` more safe lines the rival moves first when that number is even.
      total += played % 2 === 0 ? -value : value;
    }
    return { line, value: total };
  });
  const best = Math.max(...options.map((option) => option.value));
  return rng.pick(options.filter((option) => option.value === best)).line;
};

/** The hard bot: exact solve at the end, chain control before it. */
export const pickHard = (sim: Sim, rng: Rng, solveBelow: number): number => {
  if (sim.left <= solveBelow) {
    const values = solveLines(sim);
    const best = Math.max(...values.values());
    return rng.pick([...values].filter(([, value]) => value === best).map(([line]) => line));
  }
  if (captures(sim).length > 0) return pickCapture(sim, rng);
  if (safe(sim).length > 0) return pickSafe(sim, rng);
  return pickOpening(sim, rng);
};
