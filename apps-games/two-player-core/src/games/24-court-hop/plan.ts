import type { Rng } from "@web-games/kit";
import type { BotLevel, LevelTable } from "../../bot/types";
import { otherSeat, type Seat } from "../../match/seats";
import {
  COURT_LENGTH,
  JUMP_STEPS,
  PLAYER_X,
  RACKET_REST,
  RACKET_RISE,
  RECOVER_STEPS,
  SLAB_HALF_H,
  SLAB_HALF_W,
} from "./constants";
import {
  advanceBall,
  contactOffset,
  hitVelocity,
  netCrossing,
  netFault,
  racketY,
  travelsToward,
} from "./flight";
import type { Ball, CourtView, JumpState } from "./types";

/** How late a bot reads the ball (steps), how far its timing is off (steps) and how often it misses a ball. */
export interface CourtLevel {
  readonly delay: number;
  readonly error: number;
  readonly lapse: number;
}

export const COURT_LEVELS: LevelTable<CourtLevel> = {
  1: { delay: 24, error: 10, lapse: 0.3 },
  2: { delay: 12, error: 3, lapse: 0.04 },
  3: { delay: 5, error: 1.5, lapse: 0 },
};

export const MAX_FLIGHT = 300;
/** The highest ball a racket can still reach: peak racket centre plus half the slab. */
export const REACH_TOP = RACKET_REST + RACKET_RISE + SLAB_HALF_H;

/** Where a seat's racket first meets an incoming ball: the near edge of its slab. */
export const contactX = (seat: Seat): number =>
  PLAYER_X[seat] + (seat === "p1" ? SLAB_HALF_W : -SLAB_HALF_W);

export interface Arrival {
  /** Fixed steps until the ball first enters the seat's slab column. */
  readonly steps: number;
  /** Ball height at that step. */
  readonly y: number;
}

/**
 * The core's own ball flight run forward: when and how high the ball reaches `seat`'s racket column.
 * Null when it is not coming, is already past the racket's near edge, would drop at the net or
 * would leave the court first.
 */
export const predictArrival = (ball: Ball, seat: Seat): Arrival | null => {
  if (!travelsToward(ball, seat)) return null;
  const edge = contactX(seat);
  if (seat === "p1" ? ball.x <= edge : ball.x >= edge) return null;
  let now = ball;
  for (let steps = 1; steps <= MAX_FLIGHT; steps += 1) {
    const next = advanceBall(now);
    const crossing = netCrossing(now, next);
    if (crossing !== null && netFault(crossing)) return null;
    if (seat === "p1" ? next.x <= edge : next.x >= edge) return { steps, y: next.y };
    if (next.x < 0 || next.x > COURT_LENGTH) return null;
    now = next;
  }
  return null;
};

/** The ball `steps` steps later, with no hit in between. */
export const advanceBy = (ball: Ball, steps: number): Ball => {
  let now = ball;
  for (let i = 0; i < steps; i += 1) now = advanceBall(now);
  return now;
};

/** Where a rival's racket is fixed `steps` from now by its jump, or null when it is free to jump again. */
export const committedCentre = (jump: JumpState, steps: number): number | null => {
  if (jump.air > 0) {
    const air = jump.air + steps;
    if (air < JUMP_STEPS) return racketY(air);
    return steps - (JUMP_STEPS - jump.air) < RECOVER_STEPS ? RACKET_REST : null;
  }
  return jump.recover > steps ? RACKET_REST : null;
};

export const OFFSET_CHOICES: readonly number[] = [0, 0.3, -0.3, 0.6, -0.6, 0.95, -0.95];

/** A planned return should clear the net by this much, so a little timing noise does not tape it. */
export const NET_MARGIN = 2;
/** The value of a return that would tape the net. */
export const FAULT = -1000;

/** How far the achieved offset may stray from the planned one (timing noise) when a shot is judged. */
export const OFFSET_SLACK = 0.2;

/** Racket centre that puts a ball at height `y` at contact `offset`, never below the resting racket. */
export const centreFor = (y: number, offset: number): number =>
  Math.max(RACKET_REST, y - offset * SLAB_HALF_H);

/** Value of the return a racket at `centre` makes of a ball arriving at `arrival`. */
const returnValue = (view: CourtView, arrival: Arrival, centre: number): number => {
  const seat = view.you;
  const rival = otherSeat(seat);
  const hit = hitVelocity(contactOffset(arrival.y, centre), seat, view.hits + 1);
  const edge = contactX(rival);
  let now: Ball = { x: contactX(seat), y: arrival.y, ...hit };
  for (let steps = 1; steps <= MAX_FLIGHT; steps += 1) {
    const next = advanceBall(now);
    const crossing = netCrossing(now, next);
    if (crossing !== null && netFault(crossing - NET_MARGIN)) return FAULT;
    if (rival === "p1" ? next.x <= edge : next.x >= edge) {
      const fixed = committedCentre(view.jumps[rival], arrival.steps + steps);
      const beyond = fixed === null ? next.y > REACH_TOP : Math.abs(next.y - fixed) > SLAB_HALF_H;
      return (beyond ? 60 : 0) - steps * 0.1;
    }
    if (next.x < 0 || next.x > COURT_LENGTH) return 60;
    now = next;
  }
  return 0;
};

/**
 * How good a return at `offset` looks, judged at the planned contact and a little either side: it
 * must clear the net, and a ball the rival cannot reach (above the top of the jump, or away from a
 * racket already committed to its jump) is worth most.
 */
export const shotValue = (view: CourtView, arrival: Arrival, offset: number): number => {
  const planned = centreFor(arrival.y, offset);
  const slack = OFFSET_SLACK * SLAB_HALF_H;
  return Math.min(
    returnValue(view, arrival, planned),
    returnValue(view, arrival, Math.max(RACKET_REST, planned - slack)),
    returnValue(view, arrival, planned + slack),
  );
};

const bestOffset = (
  view: CourtView,
  arrival: Arrival,
  choices: readonly number[],
): { offset: number; value: number } => {
  let best = { offset: 0, value: Number.NEGATIVE_INFINITY };
  for (const offset of choices) {
    const value = shotValue(view, arrival, offset);
    if (value > best.value) best = { offset, value };
  }
  return best;
};

/** Medium aims within this contact offset. */
export const MEDIUM_REACH = 0.6;

/**
 * The contact offset a bot of `level` aims for on this ball. Easy takes any contact; medium picks
 * the best shot within 0.6 of the centre (a lob only when nothing else clears the net) and goes for
 * the centre when the rival has just landed; hard picks the best of all.
 */
export const aimOffset = (
  view: CourtView,
  arrival: Arrival | null,
  level: BotLevel,
  rng: Rng,
): number => {
  if (level === 1) return rng.float(-1, 1);
  if (arrival === null) return 0;
  if (level === 3) return bestOffset(view, arrival, OFFSET_CHOICES).offset;
  if (view.jumps[otherSeat(view.you)].recover > 0 && shotValue(view, arrival, 0) > FAULT) return 0;
  const near = bestOffset(
    view,
    arrival,
    OFFSET_CHOICES.filter((offset) => Math.abs(offset) <= MEDIUM_REACH),
  );
  return near.value > FAULT ? near.offset : bestOffset(view, arrival, OFFSET_CHOICES).offset;
};
