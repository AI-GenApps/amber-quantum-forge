import type { Rng } from "@web-games/kit";
import { otherSeat, type PerSeat, SEATS, type Seat } from "../../match/seats";
import type { InitContext, RoundOutcome } from "../../match/types";
import { flyBall, halfOwner, restingBall, shoot } from "./ball";
import {
  CARRY_Z,
  GUARD_TICKS,
  PAUSE_TICKS,
  PICKUP_LOCK,
  PICKUP_R,
  PICKUP_Z,
  SHOT_CLOCK,
  START,
  TARGET_BASKETS,
} from "./constants";
import { stickToCourt, toFrame, turnVector } from "./frame";
import { confine, movePlayer, separate } from "./players";
import type { Ball, HoopsAction, HoopsState, HoopsView, Player, PlayerView } from "./types";

const standing = (seat: Seat): Player => ({ ...START[seat], vx: 0, vy: 0, sx: 0, sy: 0 });

/** The ball in the hands of `seat`, at its feet. */
const heldBy = (seat: Seat, player: Player): Ball => ({
  ...restingBall(player.x, player.y),
  z: CARRY_Z,
  holder: seat,
});

/**
 * A fresh game with `server` holding the ball. Without `server`, a seeded coin (a jump ball) gives
 * the first possession, so the match start seat gets no edge.
 */
export const startHoops = (rng: Rng, server: Seat = rng.chance(0.5) ? "p1" : "p2"): HoopsState => {
  const players = { p1: standing("p1"), p2: standing("p2") };
  return {
    tick: 0,
    phase: "play",
    pauseLeft: 0,
    baskets: { p1: 0, p2: 0 },
    players,
    ball: heldBy(server, players[server]),
    server,
    last: null,
    winner: null,
  };
};

export const initHoops = (context: InitContext): HoopsState => startHoops(context.rng);

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

/** A steer needs two finite numbers (the core clamps the length); a release needs nothing. `seat`, if given, is the sender. */
export const isLegalAction = (state: HoopsState, seat: Seat, action: HoopsAction): boolean => {
  if (state.winner !== null || !SEATS.includes(seat)) return false;
  if (typeof action !== "object" || action === null) return false;
  if (action.seat !== undefined && action.seat !== seat) return false;
  if (action.type === "release") return true;
  return action.type === "steer" && isFiniteNumber(action.x) && isFiniteNumber(action.y);
};

const withStick = (player: Player, x: number, y: number): Player => ({ ...player, sx: x, sy: y });

/** A steer moves the stick; a release zeroes it and a seat that carries the ball shoots it. */
export const applyAction = (
  state: HoopsState,
  seat: Seat,
  action: HoopsAction,
  rng: Rng,
): HoopsState => {
  if (!isLegalAction(state, seat, action)) {
    throw new Error(`hoops duel: ${seat} cannot send ${String((action as HoopsAction)?.type)} now`);
  }
  const player = state.players[seat];
  if (action.type === "steer") {
    const stick = stickToCourt(seat, action.x, action.y);
    return { ...state, players: { ...state.players, [seat]: withStick(player, stick.x, stick.y) } };
  }
  const released: HoopsState = {
    ...state,
    players: { ...state.players, [seat]: withStick(player, 0, 0) },
  };
  if (state.ball.holder !== seat || state.phase !== "play") return released;
  return { ...released, ball: shoot(seat, player, false, rng) };
};

const leaderOf = (baskets: PerSeat<number>): Seat | "draw" =>
  baskets.p1 === baskets.p2 ? "draw" : baskets.p1 > baskets.p2 ? "p1" : "p2";

/** A basket: the ball hangs at the ring, the pause starts and the conceding seat will serve. */
const score = (state: HoopsState, scorer: Seat, ball: Ball): HoopsState => {
  const baskets = { ...state.baskets, [scorer]: state.baskets[scorer] + 1 };
  return {
    ...state,
    baskets,
    phase: "pause",
    pauseLeft: PAUSE_TICKS,
    ball,
    server: otherSeat(scorer),
    last: { scorer, x: ball.x, y: ball.y },
    winner: baskets[scorer] >= TARGET_BASKETS ? scorer : null,
  };
};

/** After the pause both players stand at their start spots and the conceding seat holds the ball. */
const serve = (state: HoopsState): HoopsState => {
  const players = { p1: standing("p1"), p2: standing("p2") };
  return {
    ...state,
    phase: "play",
    pauseLeft: 0,
    players,
    ball: heldBy(state.server, players[state.server]),
  };
};

/** A loose ball is picked up by the seat that owns its half, if it is low, near and not locked out. */
export const canPick = (ball: Ball, player: Player, seat: Seat): boolean =>
  ball.holder === null &&
  !ball.inFlight &&
  ball.z < PICKUP_Z &&
  halfOwner(ball.y) === seat &&
  Math.hypot(ball.x - player.x, ball.y - player.y) <= PICKUP_R &&
  !(ball.shooter === seat && ball.shotAge < PICKUP_LOCK);

const pickUp = (state: HoopsState): HoopsState => {
  for (const seat of SEATS) {
    if (canPick(state.ball, state.players[seat], seat)) {
      return { ...state, ball: heldBy(seat, state.players[seat]) };
    }
  }
  return state;
};

/** The carried ball follows its holder; at the end of the shot clock it is shot with double spread. */
const carryStep = (state: HoopsState, rng: Rng): HoopsState => {
  const holder = state.ball.holder as Seat;
  const player = state.players[holder];
  const held = state.ball.held + 1;
  if (held >= SHOT_CLOCK) return { ...state, ball: shoot(holder, player, true, rng) };
  return { ...state, ball: { ...heldBy(holder, player), held } };
};

const movePlayers = (state: HoopsState): HoopsState => {
  const carry = (seat: Seat) => state.ball.holder === seat;
  const moved = {
    p1: movePlayer("p1", state.players.p1, carry("p1")),
    p2: movePlayer("p2", state.players.p2, carry("p2")),
  };
  const apart = separate(moved);
  return {
    ...state,
    players: {
      p1: confine("p1", apart.p1, carry("p1")),
      p2: confine("p2", apart.p2, carry("p2")),
    },
  };
};

const finishByGuard = (state: HoopsState): HoopsState => ({
  ...state,
  winner: leaderOf(state.baskets),
});

/** One fixed step: players move, a carried ball follows (or is forced out), a loose ball flies and baskets are scored. */
export const stepHoops = (state: HoopsState, rng: Rng): HoopsState => {
  if (state.winner !== null) return state;
  const timed: HoopsState = { ...state, tick: state.tick + 1 };
  if (timed.tick >= GUARD_TICKS) return finishByGuard(timed);
  if (timed.phase === "pause") {
    const pauseLeft = timed.pauseLeft - 1;
    return pauseLeft <= 0 ? serve(timed) : { ...timed, pauseLeft };
  }
  const moved = movePlayers(timed);
  if (moved.ball.holder !== null) return carryStep(moved, rng);
  const flight = flyBall(moved.ball);
  if (flight.scored !== null) return score(moved, flight.scored, flight.ball);
  return pickUp({ ...moved, ball: flight.ball });
};

export const outcomeOf = (state: HoopsState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

const playerView = (state: HoopsState, seat: Seat, of: Seat): PlayerView => {
  const player = state.players[of];
  const at = toFrame(seat, player.x, player.y);
  const v = turnVector(seat, player.vx, player.vy);
  return { x: at.x, y: at.y, vx: v.x, vy: v.y, carrying: state.ball.holder === of };
};

export const viewOf = (state: HoopsState, seat: Seat): HoopsView => {
  const at = toFrame(seat, state.ball.x, state.ball.y);
  const v = turnVector(seat, state.ball.vx, state.ball.vy);
  const last = state.last;
  return {
    you: seat,
    tick: state.tick,
    phase: state.phase,
    pauseLeft: state.pauseLeft,
    baskets: state.baskets,
    me: playerView(state, seat, seat),
    rival: playerView(state, seat, otherSeat(seat)),
    ball: { ...state.ball, x: at.x, y: at.y, vx: v.x, vy: v.y },
    shotLeft: state.ball.holder === seat ? SHOT_CLOCK - state.ball.held : 0,
    last: last === null ? null : { ...last, ...toFrame(seat, last.x, last.y) },
    over: state.winner !== null,
    winner: state.winner,
  };
};
