import { HALF, HEIGHT, PADDLE_RADIUS, WIDTH } from "./constants";
import { arrivalX, CONTACT, chooseShot, foldX, type HockeyLevel, inOwnHalf } from "./plan";
import type { HockeyView, Mover, Point } from "./types";

/** A puck slower than this is "slow" for the attack rule (units per second). */
const SLOW_SPEED = 45;
/** How close a puck must come before an easy bot swings at it. */
const EASY_REACH = 40;
/** Steps before arrival at which a bot lunges through an incoming puck. */
const LUNGE_STEPS = 9;

/** Keeps a point where a paddle can stand: inside the walls, on the bot's own half. */
export const clampOwn = (point: Point): Point => ({
  x: Math.min(WIDTH - PADDLE_RADIUS, Math.max(PADDLE_RADIUS, point.x)),
  y: Math.min(HEIGHT - PADDLE_RADIUS, Math.max(HALF + PADDLE_RADIUS, point.y)),
});

const unit = (from: Point, to: Point): Point => {
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  return { x: (to.x - from.x) / length, y: (to.y - from.y) / length };
};

const offset = (point: Point, dir: Point, by: number): Point => ({
  x: point.x + dir.x * by,
  y: point.y + dir.y * by,
});

/**
 * Where to go to hit a resting or slow puck along `shot`: first round to the side, then behind it,
 * then through. Falls back to a straight poke when the spot behind the puck is off the paddle's half.
 */
export const attackTarget = (paddle: Point, puck: Point, shot: Point): Point => {
  const dir = unit(puck, shot);
  const rel = { x: paddle.x - puck.x, y: paddle.y - puck.y };
  const along = rel.x * dir.x + rel.y * dir.y;
  const lateral = rel.x * -dir.y + rel.y * dir.x;
  const behind = offset(puck, dir, -(CONTACT + 6));
  const reachable = clampOwn(behind);
  if (Math.hypot(reachable.x - behind.x, reachable.y - behind.y) > 3) return puck;
  if (along < -CONTACT * 0.8 && Math.abs(lateral) < 5) return offset(puck, dir, 10);
  if (along > -CONTACT * 0.5) {
    const side = lateral >= 0 ? 1 : -1;
    const around = {
      x: puck.x - dir.y * side * (CONTACT + 12),
      y: puck.y + dir.x * side * (CONTACT + 12),
    };
    return offset(clampOwn(around), dir, -4);
  }
  return behind;
};

/** Speed the bot wants a return shot to leave with (units per second). */
const SHOT_SPEED = 300;

/**
 * A puck is coming: stand where it will arrive, placed so the bounce sends it along the line to
 * `shot`, and lunge through it as it gets there. The paddle's push along the contact normal `n`
 * only changes the speed, so the normal that turns the puck's velocity into the wanted one is
 * `n = unit(SHOT_SPEED * wanted - velocity)`.
 */
const counter = (puck: Mover, arrival: Point, shot: Point, steps: number): Point => {
  const wanted = unit(arrival, shot);
  const n = unit(
    { x: 0, y: 0 },
    { x: SHOT_SPEED * wanted.x - puck.vx, y: SHOT_SPEED * wanted.y - puck.vy },
  );
  const contact = offset(arrival, n, -CONTACT);
  if (steps <= LUNGE_STEPS) return clampOwn(offset(contact, n, 14));
  return clampOwn(offset(contact, n, -6));
};

/** What the bot reckons the puck is doing now, given a reading `delay` steps old. */
export const estimate = (puck: Mover, delay: number): Mover => {
  const ahead = delay / 60;
  return {
    x: foldX(puck.x + puck.vx * ahead, 3),
    y: puck.y + puck.vy * ahead,
    vx: puck.vx,
    vy: puck.vy,
  };
};

export const decide = (
  view: HockeyView,
  puck: Mover,
  level: HockeyLevel,
  jitter: number,
  slip: number,
): Point => {
  const paddle = view.own;
  const speed = Math.hypot(puck.vx, puck.vy);
  const homeX = level.attackSlow ? WIDTH / 2 : WIDTH / 2 + (puck.x - WIDTH / 2) * 0.4;
  const home = { x: homeX, y: level.defendY };
  const toward = puck.vy > 3;
  const reach = level.attackSlow || Math.hypot(paddle.x - puck.x, paddle.y - puck.y) < EASY_REACH;
  const beyondLine = puck.y > level.defendY + CONTACT;
  const shoot = (from: Point): Point => chooseShot(level, from, view.rival, jitter);
  if (inOwnHalf(puck) && (beyondLine || (reach && speed < SLOW_SPEED))) {
    return attackTarget(paddle, puck, shoot(puck));
  }
  const x = toward ? arrivalX(puck, level.defendY, level.bounces) : null;
  if (x === null) return home;
  const arrival = { x: clampOwn({ x: x + slip, y: level.defendY }).x, y: level.defendY };
  if (!level.attackSlow) return arrival;
  const steps = ((level.defendY - puck.y) / puck.vy) * 60;
  return counter(puck, arrival, shoot(arrival), steps);
};
