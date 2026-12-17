import { FRAMES, PIN_COUNT } from "./constants";
import type { FrameCard, FrameMark } from "./types";

/** Where a seat is on its card: the frame, the roll within it, and whether the rack is full. */
export interface NextRoll {
  /** 0 to 3. */
  readonly frame: number;
  /** 0 to 2. */
  readonly rollNo: number;
  /** A full rack of ten pins (else the pins left standing by the roll before). */
  readonly fresh: boolean;
}

const isStrike = (frame: readonly number[]): boolean => frame[0] === PIN_COUNT;
const isSpare = (frame: readonly number[]): boolean =>
  frame.length >= 2 && !isStrike(frame) && (frame[0] ?? 0) + (frame[1] ?? 0) === PIN_COUNT;

/** Rolls the last frame holds: two, or three after a strike or a spare. */
const lastFrameSize = (frame: readonly number[]): number =>
  isStrike(frame) || isSpare(frame) ? 3 : 2;

/** Splits the flat list of pins per roll into frames; a frame may still be waiting for rolls. */
const splitFrames = (rolls: readonly number[]): number[][] => {
  const frames: number[][] = [];
  let at = 0;
  for (let frame = 0; frame < FRAMES && at < rolls.length; frame += 1) {
    if (frame < FRAMES - 1) {
      const size = rolls[at] === PIN_COUNT ? 1 : 2;
      frames.push(rolls.slice(at, at + size));
      at += size;
    } else {
      const mine = rolls.slice(at, at + 3);
      frames.push(mine.slice(0, mine.length >= 2 ? lastFrameSize(mine) : 3));
    }
  }
  return frames;
};

const isComplete = (frame: readonly number[], index: number): boolean => {
  if (index < FRAMES - 1) return isStrike(frame) || frame.length === 2;
  return frame.length >= 2 && frame.length === lastFrameSize(frame);
};

const markOf = (frame: readonly number[], index: number): FrameMark => {
  if (!isComplete(frame, index)) return "pending";
  return isStrike(frame) ? "strike" : isSpare(frame) ? "spare" : "open";
};

const sum = (values: readonly number[]): number => values.reduce((a, b) => a + b, 0);

/** Points of one frame, or null while its bonus rolls are still to come. */
const frameScore = (
  rolls: readonly number[],
  frame: readonly number[],
  index: number,
  at: number,
): number | null => {
  if (!isComplete(frame, index)) return null;
  if (index === FRAMES - 1 || (!isStrike(frame) && !isSpare(frame))) return sum(frame);
  const bonus = rolls.slice(at + frame.length, at + frame.length + (isStrike(frame) ? 2 : 1));
  return bonus.length === (isStrike(frame) ? 2 : 1) ? PIN_COUNT + sum(bonus) : null;
};

/** The scoreboard for a seat's rolls: marks, and the running total through each settled frame. */
export const scoreCard = (rolls: readonly number[]): FrameCard[] => {
  const frames = splitFrames(rolls);
  let at = 0;
  let total: number | null = 0;
  return Array.from({ length: FRAMES }, (_, index) => {
    const frame = frames[index] ?? [];
    const points: number | null = frameScore(rolls, frame, index, at);
    total = total !== null && points !== null ? total + points : null;
    at += frame.length;
    return { rolls: frame, mark: markOf(frame, index), total };
  });
};

/** The running total: the total through the last frame whose points are settled. */
export const totalOf = (rolls: readonly number[]): number =>
  scoreCard(rolls).reduce((last, card) => card.total ?? last, 0);

/** What a seat rolls next, or null once its four frames (and any bonus rolls) are done. */
export const nextRoll = (rolls: readonly number[]): NextRoll | null => {
  const frames = splitFrames(rolls);
  const index = frames.length - 1;
  const current = frames[index];
  if (current === undefined || isComplete(current, index)) {
    return index + 1 >= FRAMES ? null : { frame: index + 1, rollNo: 0, fresh: true };
  }
  const first = current[0] ?? 0;
  if (index < FRAMES - 1) return { frame: index, rollNo: 1, fresh: false };
  if (current.length === 1) return { frame: index, rollNo: 1, fresh: first === PIN_COUNT };
  const second = current[1] ?? 0;
  const full = isSpare(current) || (first === PIN_COUNT && second === PIN_COUNT);
  return { frame: index, rollNo: 2, fresh: full };
};

/** The highest a seat can score: four strikes and two bonus strikes. */
export const MAX_SCORE = 120;
