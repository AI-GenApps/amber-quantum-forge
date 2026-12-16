import type { Rng } from "@web-games/kit";
import { otherSeat, type PerSeat, type Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";
import { CROWN_AT, GOAL_TICKS, GRACE_TICKS, GUARD_TICKS, PICKUP_R, START } from "./constants";
import { turn, turnObstacle } from "./geometry";
import { distance, moveRunner, resolveWorld, separate, touching } from "./motion";
import type { CrownAction, CrownState, CrownView, Mover, Obstacle, Vec } from "./types";
import { buildYard } from "./yard";

const ZERO: Vec = { x: 0, y: 0 };

const startMover = (seat: Seat): Mover => ({ ...START[seat], vx: 0, vy: 0 });

export const initCrown = (rng: Rng, firstSeat: Seat): CrownState => ({
  tick: 0,
  obstacles: buildYard(rng),
  runners: { p1: startMover("p1"), p2: startMover("p2") },
  sticks: { p1: ZERO, p2: ZERO },
  holder: null,
  banked: { p1: 0, p2: 0 },
  immune: { p1: 0, p2: 0 },
  lockout: { p1: 0, p2: 0 },
  firstSeat,
  result: null,
});

/** A seat's stick (x right, y up on its own screen) as a world vector: seat 2 sits turned half a turn. */
export const stickToWorld = (seat: Seat, x: number, y: number): Vec => {
  const cx = Math.min(1, Math.max(-1, x));
  const cy = Math.min(1, Math.max(-1, y));
  const length = Math.hypot(cx, cy);
  const scale = length > 1 ? 1 / length : 1;
  return seat === "p1" ? { x: cx * scale, y: -cy * scale } : { x: -cx * scale, y: cy * scale };
};

/** The same vector the other way, for the view. */
const stickFromWorld = (seat: Seat, stick: Vec): Vec =>
  seat === "p1" ? { x: stick.x, y: -stick.y } : { x: -stick.x, y: stick.y };

const isAction = (action: unknown): action is CrownAction => {
  if (typeof action !== "object" || action === null) return false;
  const { type, seat } = action as { type?: unknown; seat?: unknown };
  if (seat !== undefined && seat !== "p1" && seat !== "p2") return false;
  if (type === "release") return true;
  const { x, y } = action as { x?: unknown; y?: unknown };
  return (
    type === "steer" &&
    typeof x === "number" &&
    typeof y === "number" &&
    Number.isFinite(x) &&
    Number.isFinite(y)
  );
};

/** A steer or release is legal while the round runs, for the seat that sends it. */
export const isLegalInput = (state: CrownState, seat: Seat, action: CrownAction): boolean =>
  isAction(action) && state.result === null && (action.seat === undefined || action.seat === seat);

export const applyInput = (state: CrownState, seat: Seat, action: CrownAction): CrownState => {
  if (!isLegalInput(state, seat, action)) {
    throw new Error(
      `crown chase: ${seat} cannot send ${String((action as CrownAction)?.type)} now`,
    );
  }
  const stick = action.type === "release" ? ZERO : stickToWorld(seat, action.x, action.y);
  return { ...state, sticks: { ...state.sticks, [seat]: stick } };
};

const tickDown = (value: number): number => Math.max(0, value - 1);

/** Who picks the crown up off the ground this step, if anyone: the nearer runner, then the first seat. */
const pickUp = (state: CrownState, runners: PerSeat<Mover>): Seat | null => {
  const d1 = distance(runners.p1, CROWN_AT);
  const d2 = distance(runners.p2, CROWN_AT);
  const near1 = d1 < PICKUP_R;
  const near2 = d2 < PICKUP_R;
  if (!near1 && !near2) return null;
  if (near1 !== near2) return near1 ? "p1" : "p2";
  if (d1 === d2) return state.firstSeat;
  return d1 < d2 ? "p1" : "p2";
};

const resultOf = (
  banked: PerSeat<number>,
  holder: Seat | null,
  tick: number,
): CrownState["result"] => {
  if (holder !== null && banked[holder] >= GOAL_TICKS) return holder;
  if (tick < GUARD_TICKS) return null;
  if (banked.p1 === banked.p2) return "draw";
  return banked.p1 > banked.p2 ? "p1" : "p2";
};

/**
 * One fixed step: both runners move, then the crown is picked up or stolen on the new positions,
 * then the runners are pushed apart, and the holder banks a step of hold time.
 */
export const stepCrown = (state: CrownState): CrownState => {
  if (state.result !== null) return state;
  const { obstacles } = state;
  const moved = {
    p1: moveRunner(state.runners.p1, state.sticks.p1, state.holder === "p1", obstacles),
    p2: moveRunner(state.runners.p2, state.sticks.p2, state.holder === "p2", obstacles),
  };
  let immune = { p1: tickDown(state.immune.p1), p2: tickDown(state.immune.p2) };
  let lockout = { p1: tickDown(state.lockout.p1), p2: tickDown(state.lockout.p2) };
  let { holder } = state;
  if (holder === null) {
    holder = pickUp(state, moved);
  } else {
    const thief = otherSeat(holder);
    if (touching(moved.p1, moved.p2) && immune[holder] === 0 && lockout[thief] === 0) {
      immune = { ...immune, [thief]: GRACE_TICKS };
      lockout = { ...lockout, [holder]: GRACE_TICKS };
      holder = thief;
    }
  }
  const [a, b] = separate(moved.p1, moved.p2);
  const runners = { p1: resolveWorld(a, obstacles), p2: resolveWorld(b, obstacles) };
  const banked =
    holder === null ? state.banked : { ...state.banked, [holder]: state.banked[holder] + 1 };
  const tick = state.tick + 1;
  return {
    ...state,
    tick,
    runners,
    holder,
    banked,
    immune,
    lockout,
    result: resultOf(banked, holder, tick),
  };
};

export const outcomeOf = (state: CrownState): RoundOutcome | null =>
  state.result === null ? null : { winner: state.result };

/** Banked hold time in seconds. */
export const scoreOf = (state: CrownState): PerSeat<number> => ({
  p1: state.banked.p1 / 60,
  p2: state.banked.p2 / 60,
});

const turnMover = (m: Mover): Mover => ({ ...turn(m), vx: 0 - m.vx, vy: 0 - m.vy });

const turnedYards = new WeakMap<readonly Obstacle[], readonly Obstacle[]>();

/** The yard as seat 2 sees it, turned half a turn; computed once per layout. */
const turnedObstacles = (obstacles: readonly Obstacle[]): readonly Obstacle[] => {
  let turned = turnedYards.get(obstacles);
  if (turned === undefined) {
    turned = obstacles.map(turnObstacle);
    turnedYards.set(obstacles, turned);
  }
  return turned;
};

export const viewOf = (state: CrownState, seat: Seat): CrownView => {
  const rival = otherSeat(seat);
  const own = (m: Mover): Mover => (seat === "p1" ? m : turnMover(m));
  const at = state.holder === null ? CROWN_AT : state.runners[state.holder];
  const crown = { x: at.x, y: at.y };
  return {
    you: seat,
    tick: state.tick,
    me: own(state.runners[seat]),
    rival: own(state.runners[rival]),
    crown: {
      ...(seat === "p1" ? crown : turn(crown)),
      holder: state.holder === null ? null : state.holder === seat ? "you" : "rival",
    },
    obstacles: seat === "p1" ? state.obstacles : turnedObstacles(state.obstacles),
    immune: { you: state.immune[seat], rival: state.immune[rival] },
    lockout: { you: state.lockout[seat], rival: state.lockout[rival] },
    banked: { you: state.banked[seat], rival: state.banked[rival] },
    stick: stickFromWorld(seat, state.sticks[seat]),
    result: state.result,
  };
};
