import type { Rng } from "@web-games/kit";
import type { PerSeat, Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";
import {
  BALL_LIFE_TICKS,
  BALL_RADIUS,
  CENTRE_Y,
  FIRST_SPAWN_TICKS,
  FLASH_TICKS,
  FRICTION,
  MAX_BALLS,
  NECK_OUT_TICKS,
  NECK_TICKS,
  OWN_POINTS,
  POINTS_TO_WIN,
  REST_SPEED,
  RIVAL_POINTS,
  ROLL_MAX_SPEED,
  ROLL_MIN_SPEED,
  SPAWN_MAX_TICKS,
  SPAWN_MIN_TICKS,
  TABLE_HEIGHT,
  TABLE_WIDTH,
  WALL_BOUNCE,
} from "./config";
import { halfOfY, isResting, toSeatFrame } from "./geometry";
import type {
  Ball,
  BallView,
  Flash,
  FlashView,
  GatorAction,
  GatorState,
  GatorView,
  Neck,
  NeckView,
} from "./types";

const both = <T>(value: T): PerSeat<T> => ({ p1: value, p2: value });

export const initialState = (): GatorState => ({
  tick: 0,
  balls: [],
  nextId: 1,
  spawnIn: FIRST_SPAWN_TICKS,
  scores: both(0),
  necks: both<Neck | null>(null),
  flashes: both<Flash | null>(null),
  winner: null,
});

const findBall = (state: GatorState, id: number): Ball | undefined =>
  state.balls.find((ball) => ball.id === id);

/**
 * A tap is legal while the round runs and the seat's neck is home: on empty water (`null`, which
 * does nothing) or on a ball whose centre is in the seat's half that no neck is reaching for yet.
 */
export const isLegal = (state: GatorState, seat: Seat, action: GatorAction): boolean => {
  if (state.winner !== null) return false;
  if (seat !== "p1" && seat !== "p2") return false;
  if (action?.type !== "tap" || state.necks[seat] !== null) return false;
  if (action.ball === null) return true;
  if (typeof action.ball !== "number" || !Number.isInteger(action.ball)) return false;
  const ball = findBall(state, action.ball);
  return ball !== undefined && ball.claimed === null && halfOfY(ball.y) === seat;
};

/** A tap on a ball starts the neck; the ball holds still until the neck arrives. */
export const apply = (state: GatorState, seat: Seat, action: GatorAction): GatorState => {
  if (!isLegal(state, seat, action)) {
    throw new Error(`70-gobble-gators: ${seat} cannot tap ${JSON.stringify(action)} now`);
  }
  if (action.ball === null) return state;
  const id = action.ball;
  return {
    ...state,
    balls: state.balls.map((ball) =>
      ball.id === id ? { ...ball, vx: 0, vy: 0, claimed: seat } : ball,
    ),
    necks: { ...state.necks, [seat]: { ball: id, age: 0 } },
  };
};

const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value));

/** One step of rolling: move, bounce off the walls, lose speed to friction. */
const roll = (ball: Ball): Ball => {
  if (ball.claimed !== null || isResting(ball)) return { ...ball, age: ball.age + 1 };
  let { x, y, vx, vy } = ball;
  x += vx;
  y += vy;
  const minX = BALL_RADIUS;
  const maxX = TABLE_WIDTH - BALL_RADIUS;
  const minY = BALL_RADIUS;
  const maxY = TABLE_HEIGHT - BALL_RADIUS;
  if (x < minX || x > maxX) {
    x = clamp(x, minX, maxX);
    vx = -vx * WALL_BOUNCE;
  }
  if (y < minY || y > maxY) {
    y = clamp(y, minY, maxY);
    vy = -vy * WALL_BOUNCE;
  }
  vx *= FRICTION;
  vy *= FRICTION;
  if (Math.hypot(vx, vy) < REST_SPEED) {
    vx = 0;
    vy = 0;
  }
  return { ...ball, x, y, vx, vy, age: ball.age + 1 };
};

const spawn = (state: GatorState, rng: Rng): GatorState => {
  const colour: Seat = rng.chance(0.5) ? "p1" : "p2";
  let dx = rng.float(-1, 1);
  let dy = rng.float(-1, 1);
  let length = Math.sqrt(dx * dx + dy * dy);
  if (length < 0.1) {
    dx = 0;
    dy = 1;
    length = 1;
  }
  const speed = rng.float(ROLL_MIN_SPEED, ROLL_MAX_SPEED);
  const ball: Ball = {
    id: state.nextId,
    colour,
    x: TABLE_WIDTH / 2,
    y: CENTRE_Y,
    vx: (dx / length) * speed,
    vy: (dy / length) * speed,
    age: 0,
    claimed: null,
  };
  return {
    ...state,
    balls: [...state.balls, ball],
    nextId: state.nextId + 1,
    spawnIn: rng.range(SPAWN_MIN_TICKS, SPAWN_MAX_TICKS),
  };
};

/** The neck arrives: the ball is eaten, the score moves, a value flashes at the ball's place. */
const eat = (state: GatorState, seat: Seat, ballId: number): GatorState => {
  const ball = findBall(state, ballId);
  if (ball === undefined) return state;
  const value = ball.colour === seat ? OWN_POINTS : RIVAL_POINTS;
  const points = Math.max(0, state.scores[seat] + value);
  return {
    ...state,
    balls: state.balls.filter((b) => b.id !== ballId),
    scores: { ...state.scores, [seat]: points },
    flashes: { ...state.flashes, [seat]: { value, x: ball.x, y: ball.y, age: 0 } },
    winner: points >= POINTS_TO_WIN ? seat : null,
  };
};

/** Moves a seat's neck on one step; at the arrival step the ball is eaten. */
const moveNeck = (state: GatorState, seat: Seat): GatorState => {
  const neck = state.necks[seat];
  if (neck === null || state.winner !== null) return state;
  const age = neck.age + 1;
  const next = {
    ...state,
    necks: { ...state.necks, [seat]: age >= NECK_TICKS ? null : { ...neck, age } },
  };
  return age === NECK_OUT_TICKS ? eat(next, seat, neck.ball) : next;
};

const tickFlash = (flash: Flash | null): Flash | null =>
  flash === null || flash.age + 1 >= FLASH_TICKS ? null : { ...flash, age: flash.age + 1 };

/**
 * One fixed step: balls roll and age out, the necks move (seat 1 first, so a same-step tie goes to
 * seat 1), the flashes count down and the dispenser may drop a ball.
 */
export const step = (state: GatorState, rng: Rng): GatorState => {
  if (state.winner !== null) return state;
  const rolled: GatorState = {
    ...state,
    tick: state.tick + 1,
    balls: state.balls
      .map(roll)
      .filter((ball) => ball.claimed !== null || ball.age < BALL_LIFE_TICKS),
    flashes: { p1: tickFlash(state.flashes.p1), p2: tickFlash(state.flashes.p2) },
    spawnIn: Math.max(0, state.spawnIn - 1),
  };
  const eaten = moveNeck(moveNeck(rolled, "p1"), "p2");
  if (eaten.winner !== null) return eaten;
  return eaten.spawnIn === 0 && eaten.balls.length < MAX_BALLS ? spawn(eaten, rng) : eaten;
};

export const outcome = (state: GatorState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

export const legalActions = (state: GatorState, seat: Seat): readonly GatorAction[] => {
  const actions: GatorAction[] = [{ type: "tap", ball: null }];
  for (const ball of state.balls) actions.push({ type: "tap", ball: ball.id });
  return actions.filter((action) => isLegal(state, seat, action));
};

const neckView = (neck: Neck | null): NeckView =>
  neck === null
    ? { phase: "idle", cooldown: 0 }
    : { phase: neck.age < NECK_OUT_TICKS ? "out" : "back", cooldown: NECK_TICKS - neck.age };

const flashView = (seat: Seat, flash: Flash | null): FlashView | null =>
  flash === null ? null : { ...flash, ...toSeatFrame(seat, flash) };

const ballView = (seat: Seat, ball: Ball): BallView => ({
  id: ball.id,
  mine: ball.colour === seat,
  ...toSeatFrame(seat, ball),
  inMyHalf: halfOfY(ball.y) === seat,
  moving: !isResting(ball),
  claimed: ball.claimed !== null,
  age: ball.age,
});

/** Everything on the pool is public, so a seat's view is the table in that seat's frame. */
export const view = (state: GatorState, seat: Seat): GatorView => ({
  you: seat,
  tick: state.tick,
  balls: state.balls.map((ball) => ballView(seat, ball)),
  scores: state.scores,
  necks: { p1: neckView(state.necks.p1), p2: neckView(state.necks.p2) },
  flashes: { p1: flashView(seat, state.flashes.p1), p2: flashView(seat, state.flashes.p2) },
});
