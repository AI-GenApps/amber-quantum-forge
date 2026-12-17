import {
  CART_ACCEL,
  CART_RADIUS,
  CART_SPEED,
  CENTER_X,
  CENTER_Y,
  DRAW_MARGIN,
  DT,
  FALL_TICKS,
  FRICTION,
  RESTITUTION,
  ROUND_TICKS,
  SHOVE_GAIN,
  STUN_SPEED,
  STUN_TICKS,
} from "./constants";
import { deckAt, onDeck } from "./deck";
import type { BumperEvent, BumperState, Cart, Verdict } from "./types";

const EPS = 1e-9;

/** Moves one cart a step: steering toward the stick's velocity (unless stunned), friction, drift. */
const moveCart = (cart: Cart): Cart => {
  const fell = cart.fell === null ? null : cart.fell + 1;
  const stun = Math.max(0, cart.stun - 1);
  let { vx, vy } = cart;
  if (fell === null && cart.stun === 0) {
    const dx = cart.sx * CART_SPEED - vx;
    const dy = cart.sy * CART_SPEED - vy;
    const need = Math.hypot(dx, dy);
    const reach = CART_ACCEL * DT;
    const scale = need > reach ? reach / need : 1;
    vx += dx * scale;
    vy += dy * scale;
  }
  const keep = 1 - FRICTION * DT;
  vx *= keep;
  vy *= keep;
  return { ...cart, x: cart.x + vx * DT, y: cart.y + vy * DT, vx, vy, stun, fell };
};

/** Cart against cart: pushed apart, then an elastic bounce where the slower cart is shoved harder. */
export const collide = (a: Cart, b: Cart): readonly [Cart, Cart, boolean] => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distance = Math.hypot(dx, dy);
  const reach = 2 * CART_RADIUS;
  if (distance >= reach) return [a, b, false];
  const nx = distance < EPS ? 0 : dx / distance;
  const ny = distance < EPS ? 1 : dy / distance;
  const push = (reach - distance) / 2;
  const apart = [
    { ...a, x: a.x - nx * push, y: a.y - ny * push },
    { ...b, x: b.x + nx * push, y: b.y + ny * push },
  ] as const;
  const approachA = a.vx * nx + a.vy * ny;
  const approachB = -(b.vx * nx + b.vy * ny);
  const closing = approachA + approachB;
  if (closing <= 0) return [apart[0], apart[1], false];
  const delta = ((1 + RESTITUTION) / 2) * closing;
  const aAttacks = approachA >= approachB;
  const shoveA = aAttacks ? delta : delta * SHOVE_GAIN;
  const shoveB = aAttacks ? delta * SHOVE_GAIN : delta;
  const hard = closing > STUN_SPEED;
  const stun = hard ? STUN_TICKS : 0;
  return [
    {
      ...apart[0],
      vx: a.vx - nx * shoveA,
      vy: a.vy - ny * shoveA,
      stun: Math.max(a.stun, stun),
    },
    {
      ...apart[1],
      vx: b.vx + nx * shoveB,
      vy: b.vy + ny * shoveB,
      stun: Math.max(b.stun, stun),
    },
    true,
  ];
};

const centreDistance = (cart: Cart): number => Math.hypot(cart.x - CENTER_X, cart.y - CENTER_Y);

/** The cart nearer the deck centre wins; within 3 units it is a drawn replay. */
export const nearerCentre = (p1: Cart, p2: Cart): Verdict => {
  const gap = centreDistance(p1) - centreDistance(p2);
  if (Math.abs(gap) <= DRAW_MARGIN) return "draw";
  return gap < 0 ? "p1" : "p2";
};

/** One fixed step: steering, carts, bumps, falls and the round guard. */
export const stepState = (state: BumperState): BumperState => {
  const tick = state.tick + 1;
  if (state.verdict !== null && state.endsAt !== null && tick > state.endsAt) {
    return { ...state, tick, events: [] };
  }
  const events: BumperEvent[] = [];
  let p1 = moveCart(state.carts.p1);
  let p2 = moveCart(state.carts.p2);
  if (p1.fell === null && p2.fell === null) {
    const [a, b, bumped] = collide(p1, p2);
    [p1, p2] = [a, b];
    if (bumped) events.push("bump");
  }
  const deck = deckAt(tick);
  const out = (cart: Cart): boolean => cart.fell === null && !onDeck(deck, cart.x, cart.y);
  const p1Out = out(p1);
  const p2Out = out(p2);
  if (p1Out) p1 = { ...p1, fell: 0, sx: 0, sy: 0 };
  if (p2Out) p2 = { ...p2, fell: 0, sx: 0, sy: 0 };
  if (p1Out || p2Out) events.push("fall");
  let { verdict, endsAt } = state;
  if (verdict === null && (p1Out || p2Out)) {
    verdict = p1Out && p2Out ? nearerCentre(p1, p2) : p1Out ? "p2" : "p1";
    endsAt = tick + FALL_TICKS;
  } else if (verdict === null && tick >= ROUND_TICKS) {
    verdict = nearerCentre(p1, p2);
    endsAt = tick;
  }
  return { ...state, tick, carts: { p1, p2 }, verdict, endsAt, events };
};
