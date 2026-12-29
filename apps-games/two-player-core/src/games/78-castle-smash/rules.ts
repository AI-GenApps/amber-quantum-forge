import type { PerSeat, Seat } from "../../match/seats";
import { otherSeat, SEATS } from "../../match/seats";
import type { InitContext, RoundOutcome } from "../../match/types";
import {
  AUTO_FIRE_TICKS,
  CHARGE_TICKS,
  DUD_TICKS,
  FLIGHT_TICKS,
  GUARD_TICKS,
  POINTS_GOAL,
  RELOAD_TICKS,
  SOLDIERS,
} from "./constants";
import {
  inSplash,
  makeSoldier,
  powerFor,
  rangeFor,
  rollSchedule,
  spawnTick,
  stepLength,
} from "./soldiers";
import type { Cannon, CastleAction, CastleState, Soldier } from "./types";

const idleCannon: Cannon = {
  held: false,
  charge: 0,
  reload: 0,
  ball: null,
  shots: 0,
  lastLanding: null,
};

export const initialState = ({ rng }: InitContext): CastleState => ({
  tick: 0,
  schedule: rollSchedule(rng),
  nextSpawn: 0,
  lanes: { p1: [], p2: [] },
  cannons: { p1: idleCannon, p2: idleCannon },
  points: { p1: 0, p2: 0 },
  seq: 0,
  lastSeq: { p1: Number.POSITIVE_INFINITY, p2: Number.POSITIVE_INFINITY },
  suddenDeath: false,
  winner: null,
});

const setCannon = (state: CastleState, seat: Seat, cannon: Cannon): CastleState => ({
  ...state,
  cannons: { ...state.cannons, [seat]: cannon },
});

/** Fires the ball: it lands `FLIGHT_TICKS` later at a range set by the power, then the cannon reloads. */
const fire = (cannon: Cannon, power: number): Cannon => ({
  ...cannon,
  held: false,
  charge: 0,
  reload: RELOAD_TICKS,
  shots: cannon.shots + 1,
  ball: { landing: rangeFor(power), eta: FLIGHT_TICKS },
});

export const isLegal = (state: CastleState, seat: Seat, action: CastleAction): boolean => {
  if (state.winner !== null || !SEATS.includes(seat)) return false;
  const held = state.cannons[seat].held;
  if (action?.type === "cancel") return held;
  return action?.type === "charge" && typeof action.on === "boolean" && held !== action.on;
};

/** Finger down starts a charge (queued during the reload); finger up fires, or cancels a queued charge. */
export const apply = (state: CastleState, seat: Seat, action: CastleAction): CastleState => {
  if (!isLegal(state, seat, action)) throw new Error("castle smash: that input is not legal now");
  const cannon = state.cannons[seat];
  if (action.type === "cancel")
    return setCannon(state, seat, { ...cannon, held: false, charge: 0 });
  const marked = { ...state, seq: state.seq + 1, lastSeq: { ...state.lastSeq, [seat]: state.seq } };
  if (action.on) return setCannon(marked, seat, { ...cannon, held: true, charge: 0 });
  if (cannon.reload > 0) return setCannon(marked, seat, { ...cannon, held: false, charge: 0 });
  return setCannon(marked, seat, fire(cannon, powerFor(cannon.charge, CHARGE_TICKS, DUD_TICKS)));
};

interface Tally {
  readonly points: PerSeat<number>;
}

const addPoints = (tally: Tally, seat: Seat, amount: number): Tally => ({
  points: { ...tally.points, [seat]: tally.points[seat] + amount },
});

/** Soldiers walk one step; the ones that reach the wall are gone and score for their sender. */
const walkLane = (lane: readonly Soldier[], tick: number): { kept: Soldier[]; leaked: number } => {
  const kept: Soldier[] = [];
  let leaked = 0;
  for (const soldier of lane) {
    const dist = soldier.dist - stepLength(soldier.type, tick);
    if (dist <= 0) leaked += SOLDIERS[soldier.type].points;
    else kept.push({ ...soldier, dist });
  }
  return { kept, leaked };
};

/** A landed ball takes one hit off every soldier in its splash; the dead score for the lane's owner. */
const splash = (
  lane: readonly Soldier[],
  landing: number,
): { kept: Soldier[]; smashed: number } => {
  const kept: Soldier[] = [];
  let smashed = 0;
  for (const soldier of lane) {
    if (!inSplash(soldier, landing)) kept.push(soldier);
    else if (soldier.hp > 1) kept.push({ ...soldier, hp: soldier.hp - 1 });
    else smashed += SOLDIERS[soldier.type].points;
  }
  return { kept, smashed };
};

const stepCannon = (cannon: Cannon): Cannon => {
  if (cannon.reload > 0) return { ...cannon, reload: cannon.reload - 1 };
  if (!cannon.held) return cannon;
  const charge = cannon.charge + 1;
  return charge >= AUTO_FIRE_TICKS ? fire(cannon, 1) : { ...cannon, charge };
};

/** Lands the ball whose time is up. Returns the cannon without it and the lane after the splash. */
const landBall = (
  cannon: Cannon,
  lane: readonly Soldier[],
): { cannon: Cannon; lane: readonly Soldier[]; smashed: number } => {
  const ball = cannon.ball;
  if (ball === null) return { cannon, lane, smashed: 0 };
  if (ball.eta > 1)
    return { cannon: { ...cannon, ball: { ...ball, eta: ball.eta - 1 } }, lane, smashed: 0 };
  const hit = splash(lane, ball.landing);
  return {
    cannon: { ...cannon, ball: null, lastLanding: ball.landing },
    lane: hit.kept,
    smashed: hit.smashed,
  };
};

/** Seat that wins now: the first to the goal, ties broken by who was accepted first. */
const decide = (state: CastleState, before: PerSeat<number>): Seat | null => {
  const { p1, p2 } = state.points;
  const reached = (seat: Seat): boolean =>
    state.points[seat] >= POINTS_GOAL ||
    (state.suddenDeath &&
      state.points[seat] !== before[seat] &&
      state.points[seat] > state.points[otherSeat(seat)]);
  const both = reached("p1") && reached("p2");
  if (!reached("p1") && !reached("p2")) return null;
  if (!both) return reached("p1") ? "p1" : "p2";
  if (p1 !== p2) return p1 > p2 ? "p1" : "p2";
  return state.lastSeq.p2 < state.lastSeq.p1 ? "p2" : "p1";
};

/** The 120 s guard: the leader wins, and level scores start sudden death. */
const guard = (state: CastleState): CastleState => {
  if (state.winner !== null || state.tick < GUARD_TICKS || state.suddenDeath) return state;
  const { p1, p2 } = state.points;
  if (p1 !== p2) return { ...state, winner: p1 > p2 ? "p1" : "p2" };
  return { ...state, suddenDeath: true };
};

export const step = (state: CastleState): CastleState => {
  if (state.winner !== null) return state;
  const tick = state.tick + 1;
  let tally: Tally = { points: state.points };
  const lanes = { ...state.lanes };
  const cannons = { ...state.cannons };
  for (const seat of SEATS) {
    const walked = walkLane(lanes[seat], tick);
    lanes[seat] = walked.kept;
    tally = addPoints(tally, otherSeat(seat), walked.leaked);
    const landed = landBall(cannons[seat], lanes[seat]);
    lanes[seat] = landed.lane;
    tally = addPoints(tally, seat, landed.smashed);
    cannons[seat] = stepCannon(landed.cannon);
  }
  let nextSpawn = state.nextSpawn;
  const spawn = state.schedule[nextSpawn];
  if (spawn !== undefined && tick >= spawnTick(nextSpawn)) {
    for (const seat of SEATS) lanes[seat] = [...lanes[seat], makeSoldier(nextSpawn, spawn)];
    nextSpawn += 1;
  }
  const moved: CastleState = { ...state, tick, lanes, cannons, points: tally.points, nextSpawn };
  const winner = decide(moved, state.points);
  return guard({ ...moved, winner });
};

export const outcome = (state: CastleState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };
