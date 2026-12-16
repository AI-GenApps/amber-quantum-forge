import type { Seat } from "@web-games/two-player-core";
import type { BloomView } from "@web-games/two-player-core/games/64-dot-bloom";
import { CELLS, SIZE } from "./geometry";

/** How a board is drawn while a chain reaction plays: who owns each cell and how many dots it holds. */
export interface Picture {
  readonly owner: readonly (Seat | null)[];
  readonly dots: readonly number[];
}

/** One step of the replay: the board as it is, and the cells that are bursting right now. */
export interface Frame extends Picture {
  readonly burst: readonly number[];
}

/** Dots a cell holds when it bursts (the core's rule, read from the waves it hands over). */
const BURST = 4;

const neighbours = (cell: number): number[] => {
  const row = Math.floor(cell / SIZE);
  const column = cell % SIZE;
  const list: number[] = [];
  if (row > 0) list.push(cell - SIZE);
  if (column < SIZE - 1) list.push(cell + 1);
  if (row < SIZE - 1) list.push(cell + SIZE);
  if (column > 0) list.push(cell - 1);
  return list;
};

/** Plays one wave the core reported onto a picture: a pure drawing aid, the core decides the rules. */
export const spread = (picture: Picture, wave: readonly number[], mover: Seat): Picture => {
  const owner = picture.owner.slice();
  const dots = picture.dots.slice();
  for (const cell of wave) dots[cell] = (dots[cell] ?? 0) - BURST;
  for (const cell of wave) {
    for (const near of neighbours(cell)) {
      dots[near] = (dots[near] ?? 0) + 1;
      owner[near] = mover;
    }
  }
  for (const cell of wave) owner[cell] = (dots[cell] ?? 0) > 0 ? mover : null;
  return { owner, dots };
};

/**
 * The pictures of one move, one per burst wave: the board with the tapped dot added and the first
 * wave bursting, then after each wave the next one. Empty when the tap did not burst anything.
 */
export const buildFrames = (before: Picture, after: BloomView): Frame[] => {
  const { last, waves } = after;
  if (last === null || waves.length === 0) return [];
  const mover: Seat = after.turn === "p1" ? "p2" : "p1";
  const dots = before.dots.slice();
  dots[last] = (dots[last] ?? 0) + 1;
  let picture: Picture = { owner: before.owner, dots };
  const frames: Frame[] = [];
  for (const wave of waves) {
    frames.push({ ...picture, burst: wave });
    picture = spread(picture, wave, mover);
  }
  return frames;
};

export const pictureOf = (view: BloomView): Picture => ({ owner: view.owner, dots: view.dots });

/** A board of `CELLS` empty cells, for tests. */
export const emptyPicture = (): Picture => ({
  owner: Array.from({ length: CELLS }, () => null),
  dots: Array.from({ length: CELLS }, () => 0),
});
