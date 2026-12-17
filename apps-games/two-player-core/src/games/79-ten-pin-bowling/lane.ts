import type { Rng } from "@web-games/kit";
import { clamp, degToRad } from "../../kits/aim";
import {
  addCircle,
  addSegment,
  type Body,
  createWorld,
  stepWorld,
  type World,
} from "../../kits/physics";
import {
  BACK_WALL_Y,
  BALL_END_Y,
  BALL_FREE_Y,
  BALL_MASS,
  BALL_RADIUS,
  BALL_RESTITUTION,
  DOWN_DISTANCE,
  GUTTER_CENTRE,
  HEAD_PIN_Y,
  HEADING_LIMIT_DEG,
  HOOK_SHIFT,
  MIN_SWIPE_LENGTH,
  MIN_SWIPE_SPEED,
  PIN_COUNT,
  PIN_DAMPING,
  PIN_MASS,
  PIN_RADIUS,
  PIN_RESTITUTION,
  PIN_ROWS,
  PIN_SPACING,
  PLAY_HALF,
  REST_SPEED,
  ROLL_CAP_STEPS,
  ROW_STEP,
  SETTLE_MAX_STEPS,
  SETTLE_MIN_STEPS,
  SIDE_WALL_X,
  SPEED_MIN,
  SPEED_SPAN,
  STEPS_PER_SECOND,
  SWIPE_SPEED_FULL,
  TOUCH_SPEED,
} from "./constants";
import type { Ball, Pin, RollAction, RollParams, RollSim } from "./types";

/** Where each pin of the triangle stands: slot 0 is the head pin, then rows of 2, 3 and 4. */
export const PIN_SLOTS: readonly { readonly x: number; readonly y: number }[] = Array.from(
  { length: PIN_ROWS },
  (_, row) =>
    Array.from({ length: row + 1 }, (_, col) => ({
      x: (col - row / 2) * PIN_SPACING,
      y: HEAD_PIN_Y + row * ROW_STEP,
    })),
).flat();

/** Does `action` describe a swipe the lane accepts? Too short, too slow or downward swipes are cancelled. */
export const isRollSwipe = (action: RollAction): boolean =>
  Number.isFinite(action.x) &&
  Number.isFinite(action.dx) &&
  Number.isFinite(action.dy) &&
  Number.isFinite(action.curve) &&
  Number.isFinite(action.speed) &&
  action.dy < 0 &&
  Math.hypot(action.dx, action.dy) >= MIN_SWIPE_LENGTH &&
  action.speed >= MIN_SWIPE_SPEED;

/** Decodes a swipe: heading within 12 degrees of straight, hook from the curvature, speed from the swipe. */
export const rollParams = (action: RollAction): RollParams => {
  const limit = degToRad(HEADING_LIMIT_DEG);
  return {
    x: clamp(action.x, -PLAY_HALF, PLAY_HALF),
    heading: clamp(Math.atan2(action.dx, -action.dy), -limit, limit),
    hook: clamp(action.curve, -1, 1),
    speed: SPEED_MIN + SPEED_SPAN * clamp(action.speed / SWIPE_SPEED_FULL, 0, 1),
    gutter: false,
  };
};

/** The roll that is thrown when the time runs out: the ball goes straight into the left gutter. */
export const gutterParams = (): RollParams => ({
  x: -PLAY_HALF,
  heading: 0,
  hook: 0,
  speed: SPEED_MIN,
  gutter: true,
});

/** The ball on its path `y` units down the lane (no gutter handling). */
const pathX = (params: RollParams, y: number): number =>
  params.x + Math.tan(params.heading) * y + params.hook * HOOK_SHIFT * (y / HEAD_PIN_Y) ** 2;

/** A rack: all ten pins at their slots, or only the standing ones. */
export const rackOf = (standing: readonly boolean[]): Pin[] =>
  PIN_SLOTS.map((slot, index) => ({
    slot: index,
    x: slot.x,
    y: slot.y,
    vx: 0,
    vy: 0,
    present: standing[index] === true,
    down: false,
  }));

export const FULL_RACK: readonly boolean[] = Array.from({ length: PIN_COUNT }, () => true);

/** The sim at the start of a roll: the standing pins and the ball at the foul line. */
export const startRoll = (standing: readonly boolean[], params: RollParams): RollSim => ({
  pins: rackOf(standing),
  ball: {
    x: params.x,
    y: 0,
    vx: 0,
    vy: 0,
    free: false,
    params,
    age: 0,
    gutter: params.gutter ? -1 : 0,
  },
  passed: -1,
  gutter: params.gutter,
});

const slotOf = (pin: Pin): { x: number; y: number } =>
  PIN_SLOTS[pin.slot] ?? { x: pin.x, y: pin.y };

interface Rink {
  readonly world: World;
  readonly pins: readonly (Body | null)[];
  readonly ball: Body | null;
}

/** The deck is rebuilt every step, so the state stays plain data. Only standing pins join the world. */
const buildRink = (sim: RollSim, rng: Rng): Rink => {
  const world = createWorld({ seed: 0, rng, maxSpeed: 600, restThreshold: 8 });
  const wall = { label: "wall", restitution: 0.4, friction: 0 } as const;
  addSegment(world, -SIDE_WALL_X, 100, -SIDE_WALL_X, BACK_WALL_Y, wall);
  addSegment(world, SIDE_WALL_X, 100, SIDE_WALL_X, BACK_WALL_Y, wall);
  addSegment(world, -SIDE_WALL_X, BACK_WALL_Y, SIDE_WALL_X, BACK_WALL_Y, wall);
  const pins = sim.pins.map((pin) =>
    pin.present
      ? addCircle(world, "dynamic", PIN_RADIUS, {
          x: pin.x,
          y: pin.y,
          vx: pin.vx,
          vy: pin.vy,
          mass: PIN_MASS,
          label: `pin-${pin.slot}`,
          restitution: PIN_RESTITUTION,
          friction: 0,
          damping: PIN_DAMPING,
        })
      : null,
  );
  const { ball } = sim;
  const body = ball?.free
    ? addCircle(world, "dynamic", BALL_RADIUS, {
        x: ball.x,
        y: ball.y,
        vx: ball.vx,
        vy: ball.vy,
        mass: BALL_MASS,
        label: "ball",
        restitution: BALL_RESTITUTION,
        friction: 0,
      })
    : null;
  return { world, pins, ball: body };
};

/** One step of the ball on its path: along it, or in the gutter once it leaves the playing width. */
const followPath = (ball: Ball): Ball => {
  const age = ball.age + 1;
  const y = (ball.params.speed * age) / STEPS_PER_SECOND;
  const dt = 1 / STEPS_PER_SECOND;
  let x = ball.gutter !== 0 ? ball.gutter * GUTTER_CENTRE : pathX(ball.params, y);
  let gutter = ball.gutter;
  if (gutter === 0 && Math.abs(x) > PLAY_HALF) {
    gutter = x < 0 ? -1 : 1;
    x = gutter * GUTTER_CENTRE;
  }
  const vx = (x - ball.x) / dt;
  const vy = (y - ball.y) / dt;
  return { ...ball, age, x, y, vx, vy, gutter, free: gutter === 0 && y >= BALL_FREE_Y };
};

const advancePin = (pin: Pin, body: Body | null): Pin => {
  if (!pin.present || body === null) return pin;
  const slot = slotOf(pin);
  const speed = Math.hypot(body.vx, body.vy);
  const moved = Math.hypot(body.x - slot.x, body.y - slot.y);
  const resting = speed < REST_SPEED;
  return {
    ...pin,
    x: body.x,
    y: body.y,
    vx: resting ? 0 : body.vx,
    vy: resting ? 0 : body.vy,
    down: pin.down || moved > DOWN_DISTANCE || speed > TOUCH_SPEED,
  };
};

/** Nothing in the world can change this step: the ball is on its path or gone, and every pin rests. */
const isIdle = (sim: RollSim): boolean =>
  !sim.ball?.free && sim.pins.every((pin) => pin.vx === 0 && pin.vy === 0);

/**
 * One fixed step of a roll: the ball follows its path, the pins move and bounce. Never changes
 * `sim`. While nothing can touch anything the physics world is skipped (`idleSkip`, on by default):
 * the result is the same as stepping it, only quicker.
 */
export const stepRoll = (sim: RollSim, rng: Rng, idleSkip = true): RollSim => {
  const idle = idleSkip && isIdle(sim);
  const rink = idle ? null : buildRink(sim, rng);
  if (rink) stepWorld(rink.world);
  const pins = rink
    ? sim.pins.map((pin, index) => advancePin(pin, rink.pins[index] ?? null))
    : sim.pins;
  const ball = nextBall(sim.ball, rink?.ball ?? null);
  const gone = ball !== null && (ball.y > BALL_END_Y || (ball.free && speedOf(ball) < REST_SPEED));
  const passed = sim.passed >= 0 ? sim.passed + 1 : gone || ball === null ? 0 : -1;
  return {
    pins,
    ball: gone ? null : ball,
    passed,
    gutter: sim.gutter || (ball?.gutter ?? 0) !== 0,
  };
};

const speedOf = (ball: Ball): number => Math.hypot(ball.vx, ball.vy);

/** The ball after the world step: a free ball is read back from its body, any other follows its path. */
const nextBall = (ball: Ball | null, body: Body | null): Ball | null => {
  if (ball === null) return null;
  if (body === null) return followPath(ball);
  return { ...ball, age: ball.age + 1, x: body.x, y: body.y, vx: body.vx, vy: body.vy };
};

/** True when the ball has left the deck and the pins have stopped (or the wait ran out). */
export const isSettled = (sim: RollSim): boolean => {
  if (sim.ball !== null || sim.passed < SETTLE_MIN_STEPS) return false;
  if (sim.passed >= SETTLE_MAX_STEPS) return true;
  return sim.pins.every((pin) => !pin.present || (pin.vx === 0 && pin.vy === 0));
};

/** Pins that are present and down. */
export const downPins = (sim: RollSim): number[] =>
  sim.pins.filter((pin) => pin.present && pin.down).map((pin) => pin.slot);

/** Which pins are still standing after a roll. */
export const standingAfter = (sim: RollSim): boolean[] =>
  sim.pins.map((pin) => pin.present && !pin.down);

/**
 * Skips the part of a roll in which the ball only follows its path and touches nothing: the result
 * is the same as stepping through it, only quicker. Bots use it to try rolls.
 */
export const fastForward = (sim: RollSim): RollSim => {
  let { ball, gutter } = sim;
  while (ball !== null && !ball.free) {
    ball = followPath(ball);
    if (ball.gutter !== 0) gutter = true;
    // a gutter ball runs to the end of the lane and never meets a pin
    if (ball.y > BALL_END_Y) ball = null;
  }
  return { ...sim, ball, gutter, passed: ball === null ? SETTLE_MAX_STEPS : sim.passed };
};

/** Plays a roll to the end from the start, as the lane will, and returns the final sim and its steps. */
export const playRoll = (
  standing: readonly boolean[],
  params: RollParams,
  rng: Rng,
  cap = ROLL_CAP_STEPS,
): { readonly sim: RollSim; readonly steps: number } => {
  let sim = fastForward(startRoll(standing, params));
  let steps = 0;
  while (!isSettled(sim) && steps < cap) {
    sim = stepRoll(sim, rng);
    steps += 1;
  }
  return { sim, steps };
};
