import type { Rng } from "@web-games/kit";
import { otherSeat, type PerSeat, type Seat } from "../../match/seats";
import type { InitContext, RoundOutcome } from "../../match/types";
import { advanceBall, keepMoving, serveSpot } from "./ball";
import {
  DRAIN_Y,
  GUARD_TICKS,
  POST_LIGHT_TICKS,
  POSTS,
  SERVE_PAUSE_TICKS,
  TABLE_HEIGHT,
  TARGET_POINTS,
} from "./constants";
import { flipperViews, restingPair, setFinger, stepFlippers } from "./flippers";
import { ballFromWorld } from "./frame";
import type { PinballAction, PinballEvent, PinballState, PinballView } from "./types";

/** A fresh serve toward `seat`: the ball waits for 1.2 s, then leaves gently toward that end. */
const waitingFor = (seat: Seat, rng: Rng): Pick<PinballState, "ball" | "serve" | "pause"> => {
  const spot = serveSpot(seat, rng.float(-1, 1));
  return { ball: spot.ball, serve: { vx: spot.vx, vy: spot.vy }, pause: SERVE_PAUSE_TICKS };
};

export const createState = (context: InitContext): PinballState => ({
  tick: 0,
  ...waitingFor(context.firstSeat, context.rng),
  flippers: { p1: restingPair(), p2: restingPair() },
  points: { p1: 0, p2: 0 },
  lit: POSTS.map(() => null),
  winner: null,
  events: [],
});

export const isLegal = (state: PinballState, seat: Seat, action: PinballAction): boolean =>
  state.winner === null &&
  (seat === "p1" || seat === "p2") &&
  action?.type === "flip" &&
  action.seat === seat &&
  (action.side === "left" || action.side === "right") &&
  typeof action.down === "boolean";

/** A finger goes down on or lifts off one of the seat's flippers. */
export const applyInput = (
  state: PinballState,
  seat: Seat,
  action: PinballAction,
): PinballState => {
  if (!isLegal(state, seat, action)) {
    throw new Error(`106-pinball-duel: ${seat} sent an input the rules refuse`);
  }
  const pair = state.flippers[seat];
  const flipper = setFinger(pair[action.side], action.down);
  if (flipper === pair[action.side]) return state;
  return {
    ...state,
    flippers: { ...state.flippers, [seat]: { ...pair, [action.side]: flipper } },
  };
};

const decide = (points: PerSeat<number>): Seat | "draw" => {
  if (points.p1 === points.p2) return "draw";
  return points.p1 > points.p2 ? "p1" : "p2";
};

/** The seat whose end the ball has drained at, if any. */
const drainedAt = (y: number): Seat | null => {
  if (y > DRAIN_Y) return "p1";
  if (y < TABLE_HEIGHT - DRAIN_Y) return "p2";
  return null;
};

const fade = (lit: readonly (number | null)[]): (number | null)[] =>
  lit.map((age) => (age === null || age + 1 >= POST_LIGHT_TICKS ? null : age + 1));

/** One fixed step: flippers, the serve pause or the ball, drains, points and the guard. */
export const stepState = (state: PinballState, context: { rng: Rng }): PinballState => {
  const tick = state.tick + 1;
  if (state.winner !== null) return { ...state, tick, events: [] };
  const { flippers, sweeps } = stepFlippers(state.flippers);
  const events: PinballEvent[] = [];
  let lit = fade(state.lit);
  let { ball, pause, serve, points } = state;
  let winner: PinballState["winner"] = null;
  if (pause > 0) {
    pause -= 1;
    if (pause === 0) {
      ball = { ...ball, vx: serve.vx, vy: serve.vy };
      events.push("serve");
    }
  } else {
    const moved = advanceBall(ball, sweeps);
    ball = keepMoving(moved.ball);
    events.push(...moved.events);
    for (const index of moved.posts) lit[index] = 0;
    const drained = drainedAt(ball.y);
    if (drained !== null) {
      const scorer = otherSeat(drained);
      points = { ...points, [scorer]: points[scorer] + 1 };
      events.push("drain");
      if (points[scorer] >= TARGET_POINTS) winner = scorer;
      else ({ ball, serve, pause } = waitingFor(drained, context.rng));
      lit = lit.map(() => null);
    }
  }
  if (winner === null && tick >= GUARD_TICKS) winner = decide(points);
  return { ...state, tick, ball, pause, serve, points, flippers, lit, winner, events };
};

export const outcome = (state: PinballState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

export const score = (state: PinballState): PerSeat<number> => state.points;

export const view = (state: PinballState, seat: Seat): PinballView => ({
  you: seat,
  tick: state.tick,
  ball: ballFromWorld(seat, state.ball),
  waiting: state.pause > 0,
  pause: state.pause,
  ...flipperViews(state.flippers, seat),
  points: { own: state.points[seat], rival: state.points[otherSeat(seat)] },
  lit: state.lit,
  ended: state.winner !== null,
  events: state.events,
});
