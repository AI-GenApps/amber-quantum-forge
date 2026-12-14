import type { Seat } from "../../match/seats";
import type { GameOptions } from "../../match/types";
import { ARROW_STEP, GUARD_STEPS, LOAD_STEPS, ROWS } from "./constants";
import { core } from "./index";
import { predictX } from "./schedule";
import type { BowAction, BowState, Disc, Lane } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1, options: GameOptions = {}): BowState =>
  core.init({
    seed,
    options,
    rng: createRng(seed),
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });

const context = { rng: createRng(0) };

export const play = (state: BowState, seat: Seat, action: BowAction): BowState =>
  core.apply(state, seat, action, context);

export const wait = (state: BowState, steps: number): BowState => {
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, context) ?? next;
  return next;
};

/** Replaces some fields of one lane. */
export const patchLane = (state: BowState, seat: Seat, patch: Partial<Lane>): BowState => ({
  ...state,
  lanes: { ...state.lanes, [seat]: { ...state.lanes[seat], ...patch } },
});

/** Steps an arrow needs to reach a row's height. */
export const stepsToRow = (row: number): number => Math.ceil((ROWS[row]?.height ?? 0) / ARROW_STEP);

/**
 * Places the lane's discs so that a shot started now with `shoot` finds the disc of `row` at
 * `targetX` when the arrow crosses that row. The other discs are parked, out of play.
 */
export const aimLaneAt = (state: BowState, seat: Seat, row: number, targetX: number): BowState => {
  const spec = ROWS[row];
  if (!spec) throw new Error(`no row ${row}`);
  const start = predictX(targetX, -1, spec.speed, spec.radius, LOAD_STEPS + stepsToRow(row));
  const discs: Disc[] = state.lanes[seat].discs.map((disc) =>
    disc.row === row
      ? { ...disc, x: start, dir: 1, alive: true }
      : { ...disc, alive: false, respawnAt: 1_000_000 },
  );
  return patchLane(state, seat, { discs });
};

/** Draws at `x` for the full load time and releases, returning the state just after the release. */
export const shoot = (state: BowState, seat: Seat, x: number): BowState =>
  play(wait(play(state, seat, { type: "draw", x }), LOAD_STEPS), seat, { type: "release" });

/** Runs steps until the lane has no arrow in flight. */
export const settle = (state: BowState, seat: Seat): BowState => {
  let next = state;
  while (next.lanes[seat].arrow !== null) next = wait(next, 1);
  return next;
};

export const nearGuard = (state: BowState): BowState => ({ ...state, tick: GUARD_STEPS - 1 });
