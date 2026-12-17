import { otherSeat, type PerSeat, type Seat } from "../../match/seats";
import type { InitContext, RoundOutcome } from "../../match/types";
import {
  COURT_LENGTH,
  GUARD_STEPS,
  HIT_COOLDOWN,
  JUMP_STEPS,
  NET_HEIGHT,
  NET_X,
  RECOVER_STEPS,
  SERVE_PAUSE,
  TARGET_POINTS,
} from "./constants";
import {
  advanceBall,
  contactOffset,
  hitVelocity,
  inSlab,
  netCrossing,
  netFault,
  racketY,
  restingBall,
  servedBall,
  travelsToward,
} from "./flight";
import type { Ball, CourtEvent, CourtState, CourtView, JumpAction, JumpState } from "./types";

const GROUNDED: JumpState = { air: 0, recover: 0 };
const SEATS = ["p1", "p2"] as const;

export const createState = ({ firstSeat }: InitContext): CourtState => ({
  tick: 0,
  score: { p1: 0, p2: 0 },
  jumps: { p1: GROUNDED, p2: GROUNDED },
  cooldown: { p1: 0, p2: 0 },
  ball: restingBall(firstSeat),
  phase: "serve",
  wait: SERVE_PAUSE,
  server: firstSeat,
  lastHitter: null,
  hits: 0,
  events: [],
});

export const canJump = (jump: JumpState): boolean => jump.air === 0 && jump.recover === 0;

export const winnerOf = (state: CourtState): Seat | null =>
  state.score.p1 >= TARGET_POINTS ? "p1" : state.score.p2 >= TARGET_POINTS ? "p2" : null;

export const outcome = (state: CourtState): RoundOutcome | null => {
  const winner = winnerOf(state);
  if (winner) return { winner };
  if (state.tick < GUARD_STEPS) return null;
  if (state.score.p1 === state.score.p2) return { winner: "draw" };
  return { winner: state.score.p1 > state.score.p2 ? "p1" : "p2" };
};

/** A tap is a jump when the seat is on the ground and out of recovery; anything else is dropped. */
export const isLegal = (state: CourtState, seat: Seat, action: JumpAction): boolean =>
  action.type === "jump" && outcome(state) === null && canJump(state.jumps[seat]);

export const applyJump = (state: CourtState, seat: Seat): CourtState => ({
  ...state,
  jumps: { ...state.jumps, [seat]: { air: 1, recover: 0 } },
  events: [...state.events, "jump"],
});

const advanceJump = ({ air, recover }: JumpState): JumpState => {
  if (air > 0)
    return air + 1 >= JUMP_STEPS ? { air: 0, recover: RECOVER_STEPS } : { air: air + 1, recover };
  return recover > 0 ? { air: 0, recover: recover - 1 } : GROUNDED;
};

const perSeat = <T>(make: (seat: Seat) => T): PerSeat<T> => ({ p1: make("p1"), p2: make("p2") });

/** Awards a point and sets up the next serve; the server alternates. */
const award = (state: CourtState, seat: Seat, events: CourtEvent[]): CourtState => {
  const server = otherSeat(state.server);
  events.push("point");
  return {
    ...state,
    score: { ...state.score, [seat]: state.score[seat] + 1 },
    phase: "serve",
    wait: SERVE_PAUSE,
    server,
    ball: restingBall(server),
    lastHitter: null,
    hits: 0,
    events,
  };
};

/** The racket that the ball is travelling toward returns it if the ball is inside the slab. */
const tryReturn = (state: CourtState, ball: Ball, events: CourtEvent[]): CourtState | null => {
  for (const seat of SEATS) {
    const centre = racketY(state.jumps[seat].air);
    if (state.cooldown[seat] > 0 || !travelsToward(ball, seat) || !inSlab(ball, seat, centre))
      continue;
    const velocity = hitVelocity(contactOffset(ball.y, centre), seat, state.hits + 1);
    events.push("hit");
    return {
      ...state,
      ball: { ...ball, ...velocity },
      cooldown: { ...state.cooldown, [seat]: HIT_COOLDOWN },
      lastHitter: seat,
      hits: state.hits + 1,
    };
  }
  return null;
};

const rallyStep = (state: CourtState, events: CourtEvent[]): CourtState => {
  const from = state.ball;
  const ball = advanceBall(from);
  if (ball.vy > 0 && from.vy < 0) events.push("bounce");
  const hitter = state.lastHitter ?? state.server;
  const crossing = netCrossing(from, ball);
  if (crossing !== null && netFault(crossing)) {
    events.push("net");
    return award(state, otherSeat(hitter), events);
  }
  if (ball.x < 0 || ball.x > COURT_LENGTH) return award(state, hitter, events);
  return tryReturn(state, ball, events) ?? { ...state, ball };
};

/** One fixed step: jumps, serve pause, ball flight, returns, faults and points. */
export const stepState = (state: CourtState): CourtState => {
  const events: CourtEvent[] = [];
  const base: CourtState = {
    ...state,
    tick: state.tick + 1,
    jumps: perSeat((seat) => advanceJump(state.jumps[seat])),
    cooldown: perSeat((seat) => Math.max(0, state.cooldown[seat] - 1)),
  };
  if (state.phase === "serve") {
    if (state.wait > 1) return { ...base, wait: state.wait - 1, events };
    events.push("serve");
    return {
      ...base,
      phase: "rally",
      wait: 0,
      ball: servedBall(state.server),
      lastHitter: state.server,
      events,
    };
  }
  return { ...rallyStep(base, events), events };
};

export const scoreOf = (state: CourtState): PerSeat<number> => state.score;

export const viewOf = (state: CourtState, seat: Seat): CourtView => ({
  you: seat,
  tick: state.tick,
  score: state.score,
  target: TARGET_POINTS,
  phase: state.phase,
  wait: state.wait,
  server: state.server,
  lastHitter: state.lastHitter,
  hits: state.hits,
  ball: state.ball,
  jumps: state.jumps,
  rackets: perSeat((s) => racketY(state.jumps[s].air)),
  net: { x: NET_X, height: NET_HEIGHT },
  events: state.events,
});
