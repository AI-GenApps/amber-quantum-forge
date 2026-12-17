import type { Rng } from "@web-games/kit";
import { otherSeat, type PerSeat, type Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";
import {
  CATCH_R,
  EDGE_Y,
  FROG_R,
  GUARD_TICKS,
  MEADOW_W,
  SLIDE_START,
  STUN_TICKS,
  TARGET_POINTS,
} from "./constants";
import { caughtFly, spawnFly, stepFly } from "./fly";
import { canShoot, clampSlide, newFrog, retract, shoot, stepFrog, tipOf } from "./frogs";
import type { Frog, FrogAction, FrogState, Point } from "./types";

export const initFrogs = (rng: Rng, first: Seat): FrogState => ({
  tick: 0,
  frogs: { p1: newFrog(SLIDE_START), p2: newFrog(SLIDE_START) },
  fly: spawnFly(rng),
  points: { p1: 0, p2: 0 },
  first,
  result: null,
});

/** A seat's own-frame x (left to right on its screen) as a meadow x: seat 2 sits turned half a turn. */
export const toWorldX = (seat: Seat, x: number): number => (seat === "p1" ? x : MEADOW_W - x);

const isAction = (action: unknown): action is FrogAction => {
  if (typeof action !== "object" || action === null) return false;
  const { type, seat } = action as { type?: unknown; seat?: unknown };
  if (seat !== undefined && seat !== "p1" && seat !== "p2") return false;
  if (type === "shoot") return true;
  const { x } = action as { x?: unknown };
  return type === "slide" && typeof x === "number" && Number.isFinite(x);
};

/** A slide is legal while the match runs; a shoot also needs a ready frog (tongue home, no cooldown, no stun). */
export const isLegalInput = (state: FrogState, seat: Seat, action: FrogAction): boolean => {
  if (!isAction(action) || state.result !== null) return false;
  if (action.seat !== undefined && action.seat !== seat) return false;
  return action.type === "slide" || canShoot(state.frogs[seat]);
};

export const applyInput = (state: FrogState, seat: Seat, action: FrogAction): FrogState => {
  if (!isLegalInput(state, seat, action)) {
    throw new Error(`frog flies: ${seat} cannot send ${String((action as FrogAction)?.type)} now`);
  }
  const frog = state.frogs[seat];
  const next: Frog =
    action.type === "shoot"
      ? shoot(frog)
      : { ...frog, targetX: clampSlide(toWorldX(seat, action.x)) };
  return { ...state, frogs: { ...state.frogs, [seat]: next } };
};

const dist = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

interface Scoring {
  readonly frogs: PerSeat<Frog>;
  readonly fly: FrogState["fly"];
  readonly points: PerSeat<number>;
}

/** A tongue tip that reaches the fly catches it; one that reaches the rival frog hits it and stuns it. */
const resolveTongue = (seat: Seat, now: Scoring): Scoring => {
  const frog = now.frogs[seat];
  if (frog.tongue.phase === "idle" || frog.tongue.scored) return now;
  const rival = otherSeat(seat);
  const tip = tipOf(seat, frog);
  const gain = { ...now.points, [seat]: now.points[seat] + 1 };
  if (now.fly.respawn === 0 && dist(tip, now.fly) <= CATCH_R) {
    return {
      frogs: { ...now.frogs, [seat]: retract(frog) },
      fly: caughtFly(now.fly),
      points: gain,
    };
  }
  if (dist(tip, { x: now.frogs[rival].x, y: EDGE_Y[rival] }) <= FROG_R) {
    return {
      ...now,
      frogs: {
        ...now.frogs,
        [seat]: retract(frog),
        [rival]: { ...now.frogs[rival], stun: STUN_TICKS },
      },
      points: gain,
    };
  }
  return now;
};

const resultOf = (points: PerSeat<number>, tick: number): FrogState["result"] => {
  const done = points.p1 >= TARGET_POINTS || points.p2 >= TARGET_POINTS;
  if (!done && tick < GUARD_TICKS) return null;
  if (points.p1 === points.p2) return "draw";
  return points.p1 > points.p2 ? "p1" : "p2";
};

/**
 * One fixed step: the fly moves, both frogs slide and move their tongues (an empty shot that ends
 * feeds the rival), then tongues are checked against the fly and the rival frog, the seat that
 * moves first being checked first.
 */
export const stepFrogs = (state: FrogState, rng: Rng): FrogState => {
  if (state.result !== null) return state;
  const order: readonly Seat[] = [state.first, otherSeat(state.first)];
  let frogs = state.frogs;
  let points = state.points;
  for (const seat of order) {
    const moved = stepFrog(frogs[seat]);
    frogs = { ...frogs, [seat]: moved.frog };
    if (moved.empty) {
      const rival = otherSeat(seat);
      points = { ...points, [rival]: points[rival] + 1 };
    }
  }
  let scoring: Scoring = { frogs, fly: stepFly(state.fly, rng), points };
  for (const seat of order) scoring = resolveTongue(seat, scoring);
  const tick = state.tick + 1;
  return { ...state, ...scoring, tick, result: resultOf(scoring.points, tick) };
};

export const outcomeOf = (state: FrogState): RoundOutcome | null =>
  state.result === null ? null : { winner: state.result };

export const scoreOf = (state: FrogState): PerSeat<number> => state.points;
