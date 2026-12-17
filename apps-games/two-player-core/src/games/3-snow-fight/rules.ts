import { otherSeat, type Seat } from "../../match/seats";
import type { InitContext, RoundOutcome } from "../../match/types";
import { AIM_TICKS, BEAT_TICKS, DAMAGE_HIT, DAMAGE_SPLASH, HEALTH, MAX_THROWS } from "./constants";
import { advance, launchShell, pullToAim, splashDamage } from "./flight";
import { frameFor, rollMound, rollPad, surfaceY, xForSeat } from "./terrain";
import type { Ball, SnowAction, SnowState, ThrowEnd, ThrowRecord } from "./types";

export const initialState = ({ rng, firstSeat }: InitContext): SnowState => ({
  tick: 0,
  turn: firstSeat,
  throws: { p1: 0, p2: 0 },
  health: { p1: HEALTH, p2: HEALTH },
  stage: "aim",
  stageTick: 0,
  pull: null,
  mound: rollMound(rng),
  pads: { p1: rollPad(rng), p2: rollPad(rng) },
  ball: null,
  marks: [],
  last: null,
  lastBy: { p1: null, p2: null },
  winner: null,
  draw: false,
});

const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

export const isLegal = (state: SnowState, seat: Seat, action: SnowAction): boolean => {
  if (
    seat !== state.turn ||
    state.stage !== "aim" ||
    action === null ||
    typeof action !== "object"
  ) {
    return false;
  }
  if (action.type === "aim") return isNumber(action.dx) && isNumber(action.dy);
  return action.type === "release" || action.type === "cancel";
};

/** Starts the flight of the held pull. The caller has checked the pull is long enough. */
const launch = (state: SnowState): SnowState => {
  const aim = state.pull === null ? null : pullToAim(state.pull);
  if (aim === null) return state;
  const frame = frameFor(state, state.turn);
  const shell = launchShell(frame, aim);
  const ball: Ball = { seat: state.turn, aim, shell, trail: [shell.pos] };
  return { ...state, stage: "flight", stageTick: state.tick, pull: null, ball };
};

export const apply = (state: SnowState, seat: Seat, action: SnowAction): SnowState => {
  if (!isLegal(state, seat, action)) throw new Error("snow fight: that input is not legal now");
  if (action.type === "aim") return { ...state, pull: { dx: action.dx, dy: action.dy } };
  if (action.type === "cancel") return { ...state, pull: null };
  // A pull that is too short is cancelled and the player aims again.
  return state.pull !== null && pullToAim(state.pull) !== null
    ? launch(state)
    : { ...state, pull: null };
};

const rivalOf = (seat: Seat): Seat => otherSeat(seat);

/** After a throw: a knock-out ends the round, the throw cap ends it on health, else the turn passes. */
const settle = (state: SnowState, beat: boolean): SnowState => {
  const thrower = state.turn;
  if (state.health[rivalOf(thrower)] <= 0) return { ...state, stage: "over", winner: thrower };
  if (state.throws.p1 >= MAX_THROWS && state.throws.p2 >= MAX_THROWS) {
    const { p1, p2 } = state.health;
    return p1 === p2
      ? { ...state, stage: "over", draw: true }
      : { ...state, stage: "over", winner: p1 > p2 ? "p1" : "p2" };
  }
  return beat ? { ...state, stage: "beat", stageTick: state.tick } : passTurn(state);
};

const passTurn = (state: SnowState): SnowState => ({
  ...state,
  turn: otherSeat(state.turn),
  stage: "aim",
  stageTick: state.tick,
  pull: null,
  ball: null,
});

/** Ends a flight: works out the damage, leaves a mark and settles the round or the turn. */
const finishThrow = (state: SnowState, end: ThrowEnd): SnowState => {
  const ball = state.ball;
  if (ball === null) return state;
  const seat = ball.seat;
  const frame = frameFor(state, seat);
  const position = ball.trail[ball.trail.length - 1] ?? ball.shell.pos;
  const landing = end === "ground" ? { x: position.x, y: surfaceY(frame, position.x) } : position;
  const splash = end === "ground" ? splashDamage(frame, landing) : { rival: false, own: false };
  const damage = end === "hit" ? DAMAGE_HIT : splash.rival ? DAMAGE_SPLASH : 0;
  const rival = rivalOf(seat);
  // A thrower is never knocked out by their own ball: self damage stops at 1 health.
  const selfDamage = Math.min(splash.own ? DAMAGE_SPLASH : 0, state.health[seat] - 1);
  const record: ThrowRecord = {
    seat,
    angle: ball.aim.angle,
    power: ball.aim.power,
    end,
    landing,
    damage,
    selfDamage,
  };
  const marks =
    end === "ground"
      ? [...state.marks, { x: xForSeat(landing.x, seat), y: landing.y, seat }]
      : state.marks;
  return settle(
    {
      ...state,
      ball: null,
      marks,
      last: record,
      lastBy: { ...state.lastBy, [seat]: record },
      throws: { ...state.throws, [seat]: state.throws[seat] + 1 },
      health: {
        ...state.health,
        [rival]: Math.max(0, state.health[rival] - damage),
        [seat]: state.health[seat] - selfDamage,
      },
    },
    true,
  );
};

const stepFlight = (state: SnowState): SnowState => {
  const ball = state.ball;
  if (ball === null) return state;
  const result = advance(frameFor(state, ball.seat), ball.shell);
  const moved: SnowState = {
    ...state,
    ball: { ...ball, shell: result.shell, trail: [...ball.trail, result.shell.pos] },
  };
  return result.end === null ? moved : finishThrow(moved, result.end);
};

/** The aim time ran out: the held pull is thrown, with no pull the turn is skipped (and counts as a throw). */
const aimTimeout = (state: SnowState): SnowState => {
  if (state.pull !== null && pullToAim(state.pull) !== null) return launch(state);
  const skipped = {
    ...state,
    throws: { ...state.throws, [state.turn]: state.throws[state.turn] + 1 },
  };
  return settle(skipped, false);
};

/** One fixed step: the aim timer runs, the ball flies, the beat counts down. */
export const step = (state: SnowState): SnowState => {
  if (state.stage === "over") return state;
  const next = { ...state, tick: state.tick + 1 };
  switch (next.stage) {
    case "aim":
      return next.tick - next.stageTick >= AIM_TICKS ? aimTimeout(next) : next;
    case "flight":
      return stepFlight(next);
    case "beat":
      return next.tick - next.stageTick >= BEAT_TICKS ? passTurn(next) : next;
    default:
      return next;
  }
};

export const outcome = (state: SnowState): RoundOutcome | null => {
  if (state.winner !== null) return { winner: state.winner };
  return state.draw ? { winner: "draw" } : null;
};
