import { sweepCircle } from "../../kits/physics";
import { otherSeat, type PerSeat, SEATS, type Seat } from "../../match/seats";
import type { InitContext, RoundOutcome, StepContext } from "../../match/types";
import {
  BALL_RADIUS,
  GUARD_STEPS,
  NET_Y,
  PAUSE_STEPS,
  RACKET_RADIUS,
  SERVE_ANGLE_DEGREES,
  SERVE_SPEED,
  STUCK_STEPS,
  TABLE_LENGTH,
  TABLE_WIDTH,
  TARGET_POINTS,
} from "./constants";
import { flyBall, returnSpeed, spinFromSwing } from "./flight";
import { ballFromWorld, fromWorld, toWorld, velocityFromWorld } from "./frame";
import { clampRacket, homeRacket, moveRacket } from "./racket";
import type { Ball, Racket, TennisAction, TennisEvent, TennisState, TennisView } from "./types";

export const createState = ({ firstSeat }: InitContext): TennisState => ({
  tick: 0,
  phase: "pause",
  pauseLeft: PAUSE_STEPS,
  rackets: { p1: homeRacket("p1"), p2: homeRacket("p2") },
  ball: null,
  points: { p1: 0, p2: 0 },
  played: 0,
  server: firstSeat,
  firstServer: firstSeat,
  lastHitter: null,
  canHit: { p1: true, p2: true },
  rallyHits: 0,
  sinceHit: 0,
  lastPoint: null,
  winner: null,
  events: [],
});

export const isLegal = (state: TennisState, seat: Seat, action: TennisAction): boolean => {
  if (state.winner !== null || !SEATS.includes(seat)) return false;
  if (action?.type === "release") return true;
  return action?.type === "move" && Number.isFinite(action.x) && Number.isFinite(action.y);
};

/** A move sets the finger target (in the seat's own frame); a release stops the racket where it is. */
export const apply = (state: TennisState, seat: Seat, action: TennisAction): TennisState => {
  if (!isLegal(state, seat, action)) {
    throw new Error(`102-table-tennis: ${seat} sent an input the rules refuse`);
  }
  const racket = state.rackets[seat];
  const next: Racket =
    action.type === "release"
      ? { ...racket, tx: racket.x, ty: racket.y, held: false }
      : { ...racket, ...targetOf(seat, action), held: true };
  return { ...state, rackets: { ...state.rackets, [seat]: next } };
};

const targetOf = (seat: Seat, point: { x: number; y: number }): { tx: number; ty: number } => {
  const target = clampRacket(seat, toWorld(seat, point));
  return { tx: target.x, ty: target.y };
};

/** The ball in front of the server's racket, sent toward the rival at a seeded angle. */
const serveBall = (state: TennisState, rng: StepContext["rng"]): Ball => {
  const seat = state.server;
  const racket = state.rackets[seat];
  const forward = seat === "p1" ? -1 : 1;
  const gap = RACKET_RADIUS + BALL_RADIUS + 1;
  const y =
    seat === "p1" ? Math.max(NET_Y + 3, racket.y - gap) : Math.min(NET_Y - 3, racket.y + gap);
  const angle = (rng.float(-SERVE_ANGLE_DEGREES, SERVE_ANGLE_DEGREES) * Math.PI) / 180;
  return {
    x: Math.min(TABLE_WIDTH - 10, Math.max(10, racket.x)),
    y,
    vx: SERVE_SPEED * Math.sin(angle) * (seat === "p1" ? 1 : -1),
    vy: forward * SERVE_SPEED * Math.cos(angle),
    spin: 0,
  };
};

const startServe = (state: TennisState, rng: StepContext["rng"]): TennisState => ({
  ...state,
  phase: "rally",
  ball: serveBall(state, rng),
  lastHitter: state.server,
  canHit: { p1: state.server !== "p1", p2: state.server !== "p2" },
  rallyHits: 0,
  sinceHit: 0,
  events: [...state.events, "serve"],
});

interface Contact {
  readonly seat: Seat;
  readonly t: number;
  readonly nx: number;
  readonly ny: number;
}

/** The earliest racket the ball touches during this step (it moves too), with CCD. */
const firstContact = (
  state: TennisState,
  from: Ball,
  to: Ball,
  rackets: PerSeat<Racket>,
): Contact | null => {
  let best: Contact | null = null;
  for (const seat of SEATS) {
    if (!state.canHit[seat]) continue;
    const before = state.rackets[seat];
    const after = rackets[seat];
    const hit = sweepCircle(
      from.x - before.x,
      from.y - before.y,
      to.x - from.x - (after.x - before.x),
      to.y - from.y - (after.y - before.y),
      0,
      0,
      RACKET_RADIUS + BALL_RADIUS,
    );
    if (hit && (best === null || hit.t < best.t)) best = { seat, t: hit.t, nx: hit.nx, ny: hit.ny };
  }
  return best;
};

/** The ball after a racket hits it: along the normal, faster for a racket moving in, spun by a sideways swing. */
const hitBall = (state: TennisState, contact: Contact, at: Ball, racket: Racket): Ball => {
  const speed = Math.hypot(at.vx, at.vy);
  const along = racket.vx * contact.nx + racket.vy * contact.ny;
  const across = racket.vx * -contact.ny + racket.vy * contact.nx;
  const out = returnSpeed(speed, along, state.rallyHits);
  return {
    x: at.x,
    y: at.y,
    vx: contact.nx * out,
    vy: contact.ny * out,
    spin: spinFromSwing(at.spin, across),
  };
};

interface Rally {
  readonly ball: Ball;
  readonly canHit: PerSeat<boolean>;
  readonly lastHitter: Seat | null;
  readonly rallyHits: number;
  readonly sinceHit: number;
  readonly events: TennisEvent[];
}

const flyAndHit = (state: TennisState, ball: Ball, rackets: PerSeat<Racket>): Rally => {
  const events: TennisEvent[] = [];
  const to = flyBall(ball);
  const contact = firstContact(state, ball, to, rackets);
  let canHit = state.canHit;
  let lastHitter = state.lastHitter;
  let rallyHits = state.rallyHits;
  let sinceHit = state.sinceHit + 1;
  let moved = to;
  if (contact) {
    const at = flyBall(ball, contact.t);
    const hit = hitBall(state, contact, at, rackets[contact.seat]);
    moved = flyBall(hit, 1 - contact.t);
    canHit = { ...canHit, [contact.seat]: false };
    lastHitter = contact.seat;
    rallyHits += 1;
    sinceHit = 0;
    events.push("hit");
  }
  if (ball.y < NET_Y !== moved.y < NET_Y) {
    canHit = { p1: true, p2: true };
    if (!contact) sinceHit = 0;
    events.push("net");
  }
  return { ball: moved, canHit, lastHitter, rallyHits, sinceHit, events };
};

/** Which seat wins the point if the ball is out of play, or null while it is still live. */
const pointWinner = (
  ball: Ball,
  lastHitter: Seat | null,
  sinceHit: number,
): [Seat | null, TennisEvent] => {
  if (ball.x < 0 || ball.x > TABLE_WIDTH) {
    return [otherSeat(lastHitter ?? "p1"), "out"];
  }
  if (ball.y < 0) return ["p1", "point"];
  if (ball.y > TABLE_LENGTH) return ["p2", "point"];
  if (sinceHit >= STUCK_STEPS) return [otherSeat(lastHitter ?? "p1"), "stuck"];
  return [null, "point"];
};

const scorePoint = (state: TennisState, seat: Seat, event: TennisEvent): TennisState => {
  const points = { ...state.points, [seat]: state.points[seat] + 1 };
  const played = state.played + 1;
  const won = points[seat] >= TARGET_POINTS;
  return {
    ...state,
    phase: won ? "over" : "pause",
    pauseLeft: PAUSE_STEPS,
    ball: null,
    points,
    played,
    server: played % 2 === 0 ? state.firstServer : otherSeat(state.firstServer),
    lastPoint: seat,
    winner: won ? seat : null,
    rallyHits: 0,
    events: event === "point" ? [...state.events, "point"] : [...state.events, event, "point"],
  };
};

/** The guard: a match that is still running after 150 s goes to the leader (a draw if level). */
const guard = (state: TennisState): TennisState => {
  const { p1, p2 } = state.points;
  return {
    ...state,
    phase: "over",
    ball: null,
    winner: p1 === p2 ? "draw" : p1 > p2 ? "p1" : "p2",
  };
};

export const step = (state: TennisState, { rng }: StepContext): TennisState => {
  const tick = state.tick + 1;
  if (state.winner !== null) return { ...state, tick, events: [] };
  const rackets = { p1: moveRacket(state.rackets.p1), p2: moveRacket(state.rackets.p2) };
  let current: TennisState = { ...state, tick, rackets, events: [] };
  if (tick >= GUARD_STEPS) return guard(current);
  if (current.phase === "pause") {
    current = { ...current, pauseLeft: current.pauseLeft - 1 };
    return current.pauseLeft <= 0 ? startServe(current, rng) : current;
  }
  const ball = current.ball as Ball;
  const rally = flyAndHit(state, ball, rackets);
  current = {
    ...current,
    ball: rally.ball,
    canHit: rally.canHit,
    lastHitter: rally.lastHitter,
    rallyHits: rally.rallyHits,
    sinceHit: rally.sinceHit,
    events: rally.events,
  };
  const [winner, event] = pointWinner(rally.ball, rally.lastHitter, rally.sinceHit);
  return winner === null ? current : scorePoint(current, winner, event);
};

export const outcome = (state: TennisState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

export const score = (state: TennisState): PerSeat<number> => state.points;

export const view = (state: TennisState, seat: Seat): TennisView => {
  const own = state.rackets[seat];
  const rival = state.rackets[otherSeat(seat)];
  return {
    you: seat,
    tick: state.tick,
    phase: state.phase,
    pauseLeft: state.pauseLeft,
    own: { ...fromWorld(seat, own), ...velocityFromWorld(seat, own), held: own.held },
    rival: { ...fromWorld(seat, rival), ...velocityFromWorld(seat, rival) },
    ball: state.ball === null ? null : ballFromWorld(seat, state.ball),
    points: state.points,
    targetPoints: TARGET_POINTS,
    server: state.server,
    lastHitter: state.lastHitter,
    canHit: state.canHit[seat],
    rallyHits: state.rallyHits,
    lastPoint: state.lastPoint,
    events: state.events,
  };
};
