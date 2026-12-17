import { otherSeat, type PerSeat, type Seat } from "../../match/seats";
import type { InitContext, RoundOutcome } from "../../match/types";
import {
  BALL_R,
  CENTRE_X,
  DT,
  FIRST_SHOT_TICKS,
  GAP_JITTER_S,
  GUARD_TICKS,
  HULL_X_MAX,
  HULL_X_MIN,
  REPLAY_HITS,
  SHIELD_MAX_X,
  SHIELD_MIN_X,
  SHIELD_STEP,
  SHIELD_W,
  SHOT_BUDGET,
  TARGET_HITS,
  TELEGRAPH_TICKS,
} from "./constants";
import { fireBall, shotGapTicks } from "./flight";
import { flipX, flipY, hullY, shieldY } from "./geometry";
import type {
  BallView,
  Boat,
  Cannonball,
  ShieldAction,
  ShieldState,
  ShieldView,
  Shot,
  ShotEvent,
  Telegraph,
} from "./types";

/** Every shot of one boat, drawn up front so a boat's fire never depends on how the other seat plays. */
const drawSchedule = (rng: InitContext["rng"]): Shot[] =>
  Array.from({ length: SHOT_BUDGET }, () => ({
    targetX: rng.float(HULL_X_MIN, HULL_X_MAX),
    jitter: rng.float(-GAP_JITTER_S, GAP_JITTER_S),
  }));

const firstBoat = (schedule: readonly Shot[]): Boat => ({
  shot: 0,
  fireAt: FIRST_SHOT_TICKS + Math.round((schedule[0]?.jitter ?? 0) * 60),
});

export const initShield = (context: InitContext): ShieldState => {
  const p1 = drawSchedule(context.rng);
  const p2 = drawSchedule(context.rng);
  return {
    tick: 0,
    shields: { p1: CENTRE_X, p2: CENTRE_X },
    aims: { p1: CENTRE_X, p2: CENTRE_X },
    boats: { p1: firstBoat(p1), p2: firstBoat(p2) },
    schedule: { p1, p2 },
    balls: [],
    nextId: 1,
    hits: { p1: 0, p2: 0 },
    blocks: { p1: 0, p2: 0 },
    target: TARGET_HITS,
    replayed: false,
    events: [],
    winner: null,
  };
};

/** A slide needs one finite number (the core clamps it to the sea). */
export const isLegalAction = (state: ShieldState, seat: Seat, action: ShieldAction): boolean => {
  if (state.winner !== null) return false;
  if (seat !== "p1" && seat !== "p2") return false;
  if (typeof action !== "object" || action === null) return false;
  return action.type === "slide" && typeof action.x === "number" && Number.isFinite(action.x);
};

const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value));

/** The shield's target in the seat's own frame, kept inside the sea. */
export const clampAim = (x: number): number => clamp(x, SHIELD_MIN_X, SHIELD_MAX_X);

export const applyAction = (state: ShieldState, seat: Seat, action: ShieldAction): ShieldState => ({
  ...state,
  aims: { ...state.aims, [seat]: flipX(seat, clampAim(action.x)) },
});

const slideShield = (x: number, aim: number): number =>
  x + clamp(aim - x, -SHIELD_STEP, SHIELD_STEP);

/** Fires every cannon whose time has come; the next shot is timed from the schedule. */
const fireCannons = (state: ShieldState, events: ShotEvent[]) => {
  let { nextId } = state;
  const balls: Cannonball[] = [];
  const boats = { ...state.boats };
  for (const seat of ["p1", "p2"] as const) {
    const boat = state.boats[seat];
    if (state.tick < boat.fireAt) continue;
    const list = state.schedule[seat];
    const shot = list[boat.shot % list.length] as Shot;
    const upcoming = list[(boat.shot + 1) % list.length] as Shot;
    balls.push(fireBall(nextId, seat, shot.targetX, state.tick));
    events.push({ kind: "fire", seat, x: CENTRE_X, y: hullY(seat) });
    nextId += 1;
    boats[seat] = {
      shot: boat.shot + 1,
      fireAt: state.tick + shotGapTicks(state.tick, upcoming.jitter),
    };
  }
  return { balls, boats, nextId };
};

interface Flight {
  readonly keep: Cannonball[];
  readonly hits: PerSeat<number>;
  readonly blocks: PerSeat<number>;
}

/** Moves every ball one step and settles shields and hulls: a ball on the shield is blocked, one past it hits. */
const flyBalls = (
  balls: readonly Cannonball[],
  shields: PerSeat<number>,
  state: ShieldState,
  events: ShotEvent[],
): Flight => {
  const keep: Cannonball[] = [];
  const hits = { ...state.hits };
  const blocks = { ...state.blocks };
  for (const ball of balls) {
    const defender = otherSeat(ball.shooter);
    const moved = { ...ball, x: ball.x + ball.vx * DT, y: ball.y + ball.vy * DT };
    const line = shieldY(defender);
    const toward = defender === "p1" ? 1 : -1;
    const before = (ball.y - line) * toward;
    const after = (moved.y - line) * toward;
    if (before < 0 && after >= 0) {
      const f = (line - ball.y) / (moved.y - ball.y);
      const cx = ball.x + (moved.x - ball.x) * f;
      if (Math.abs(cx - shields[defender]) <= SHIELD_W / 2 + BALL_R) {
        blocks[defender] += 1;
        events.push({ kind: "block", seat: defender, x: cx, y: line });
        continue;
      }
    }
    if ((moved.y - hullY(defender)) * toward >= 0) {
      hits[ball.shooter] += 1;
      events.push({ kind: "hit", seat: defender, x: moved.x, y: hullY(defender) });
      continue;
    }
    keep.push(moved);
  }
  return { keep, hits, blocks };
};

/** The winner at the target (a tie there is replayed once), or at the guard by hits, then blocks. */
const decide = (
  state: ShieldState,
): Pick<ShieldState, "winner" | "hits" | "target" | "replayed"> => {
  const { hits, target, replayed } = state;
  const reached = { p1: hits.p1 >= target, p2: hits.p2 >= target };
  if (reached.p1 && reached.p2) {
    return replayed
      ? { winner: "draw", hits, target, replayed }
      : {
          winner: null,
          hits: { p1: REPLAY_HITS, p2: REPLAY_HITS },
          target: REPLAY_HITS + 1,
          replayed: true,
        };
  }
  if (reached.p1 || reached.p2) return { winner: reached.p1 ? "p1" : "p2", hits, target, replayed };
  if (state.tick < GUARD_TICKS) return { winner: null, hits, target, replayed };
  const lead = (value: PerSeat<number>): Seat | null =>
    value.p1 === value.p2 ? null : value.p1 > value.p2 ? "p1" : "p2";
  return { winner: lead(hits) ?? lead(state.blocks) ?? "draw", hits, target, replayed };
};

/** One fixed step: shields slide, due cannons fire, balls fly, and the score is settled. */
export const stepShield = (state: ShieldState): ShieldState => {
  if (state.winner !== null) return state;
  const tick = state.tick + 1;
  const events: ShotEvent[] = [];
  const shields = {
    p1: slideShield(state.shields.p1, state.aims.p1),
    p2: slideShield(state.shields.p2, state.aims.p2),
  };
  const timed = { ...state, tick, shields };
  const fired = fireCannons(timed, events);
  const flown = flyBalls([...state.balls, ...fired.balls], shields, timed, events);
  const settled = {
    ...timed,
    boats: fired.boats,
    nextId: fired.nextId,
    balls: flown.keep,
    hits: flown.hits,
    blocks: flown.blocks,
    events,
  };
  return { ...settled, ...decide(settled) };
};

export const outcomeOf = (state: ShieldState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

const telegraphOf = (state: ShieldState, seat: Seat): Telegraph | null => {
  const left = state.boats[seat].fireAt - state.tick;
  if (left <= 0 || left > TELEGRAPH_TICKS) return null;
  const list = state.schedule[seat];
  return { targetX: (list[state.boats[seat].shot % list.length] as Shot).targetX, left };
};

export const viewOf = (state: ShieldState, seat: Seat): ShieldView => {
  const turn = seat === "p2";
  const flip = turn ? -1 : 1;
  const x = (value: number) => flipX(seat, value);
  const ballView = (ball: Cannonball): BallView => ({
    id: ball.id,
    shooter: ball.shooter,
    x: x(ball.x),
    y: flipY(seat, ball.y),
    vx: ball.vx * flip,
    vy: ball.vy * flip,
    targetX: x(ball.targetX),
  });
  const telegraph = (owner: Seat): Telegraph | null => {
    const warning = telegraphOf(state, owner);
    return warning === null ? null : { ...warning, targetX: x(warning.targetX) };
  };
  return {
    you: seat,
    tick: state.tick,
    over: state.winner !== null,
    shields: { p1: x(state.shields.p1), p2: x(state.shields.p2) },
    aims: { p1: x(state.aims.p1), p2: x(state.aims.p2) },
    telegraphs: { p1: telegraph("p1"), p2: telegraph("p2") },
    balls: state.balls.map(ballView),
    hits: state.hits,
    blocks: state.blocks,
    target: state.target,
    events: state.events.map((event) => ({ ...event, x: x(event.x), y: flipY(seat, event.y) })),
  };
};
