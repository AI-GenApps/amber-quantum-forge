import { BOX_COUNT, BOX_LINES, LINE_BOXES, LINE_COUNT } from "./geometry";
import type { DotsState } from "./rules";

/**
 * A scratch position for the bots' look-ahead: plain arrays that are changed in place, so a search
 * can try thousands of lines cheaply. It is built from a seat's view and never leaves the bot.
 */
export interface Sim {
  readonly drawn: Uint8Array;
  readonly sides: Uint8Array;
  left: number;
}

export const simFrom = (state: DotsState): Sim => ({
  drawn: Uint8Array.from(state.lines, (owner) => (owner === null ? 0 : 1)),
  sides: Uint8Array.from(state.sides),
  left: LINE_COUNT - state.drawn,
});

export const cloneSim = (sim: Sim): Sim => ({
  drawn: sim.drawn.slice(),
  sides: sim.sides.slice(),
  left: sim.left,
});

/** Draws `line` and returns how many boxes it completed. */
export const drawOn = (sim: Sim, line: number): number => {
  sim.drawn[line] = 1;
  sim.left -= 1;
  let completed = 0;
  for (const box of LINE_BOXES[line] ?? []) {
    sim.sides[box] = (sim.sides[box] ?? 0) + 1;
    if (sim.sides[box] === 4) completed += 1;
  }
  return completed;
};

export const undrawn = (sim: Sim): number[] => {
  const open: number[] = [];
  for (let line = 0; line < LINE_COUNT; line += 1) if (sim.drawn[line] === 0) open.push(line);
  return open;
};

/** Undrawn lines that complete a box. */
export const captures = (sim: Sim): number[] =>
  undrawn(sim).filter((line) => (LINE_BOXES[line] ?? []).some((box) => sim.sides[box] === 3));

/** Undrawn lines that give no box a third side. */
export const safe = (sim: Sim): number[] =>
  undrawn(sim).filter((line) => (LINE_BOXES[line] ?? []).every((box) => (sim.sides[box] ?? 0) < 2));

/** How many boxes one line would complete right now (0, 1 or 2). */
export const completes = (sim: Sim, line: number): number =>
  (LINE_BOXES[line] ?? []).filter((box) => sim.sides[box] === 3).length;

/** The undrawn lines of one box. */
export const openLines = (sim: Sim, box: number): number[] =>
  (BOX_LINES[box] ?? []).filter((line) => sim.drawn[line] === 0);

/** The opponent takes every free box in turn; returns how many boxes that is. */
export const takeAll = (sim: Sim): number => {
  let taken = 0;
  for (;;) {
    const line = captures(sim)[0];
    if (line === undefined) return taken;
    taken += drawOn(sim, line);
  }
};

export const boxesLeft = (sim: Sim): number => {
  let open = 0;
  for (let box = 0; box < BOX_COUNT; box += 1) if (sim.sides[box] !== 4) open += 1;
  return open;
};
