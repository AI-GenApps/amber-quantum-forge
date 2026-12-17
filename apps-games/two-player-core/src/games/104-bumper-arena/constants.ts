/**
 * Bumper Arena in world units, y growing downwards. The world is 100 by 160; the deck floats in
 * the middle of it. Seat 1 starts at the bottom, seat 2 at the top; every view is turned into the
 * seat's own frame (own cart at the bottom), so one bot and one view serve both seats.
 */
export const WORLD_WIDTH = 100;
export const WORLD_HEIGHT = 160;
export const CENTER_X = WORLD_WIDTH / 2;
export const CENTER_Y = WORLD_HEIGHT / 2;

/** Deck size at the start of a round, and its smallest size once the squeeze is done. */
export const DECK_WIDTH = 70;
export const DECK_LENGTH = 120;
export const DECK_MIN_WIDTH = 40;
export const DECK_MIN_LENGTH = 90;
export const DECK_CORNER = 12;
/** The squeeze starts 12 s into a round and takes 1 unit a second from each side. */
export const SQUEEZE_START_TICKS = 12 * 60;
export const SQUEEZE_RATE = 1;

export const CART_RADIUS = 6;
export const CART_SPEED = 40;
export const CART_ACCEL = 100;
/** Friction on the deck, per second. */
export const FRICTION = 1.4;
export const RESTITUTION = 0.9;
/** The faster cart shoves the slower one this much harder. */
export const SHOVE_GAIN = 1.3;
export const STUN_SPEED = 30;
export const STUN_TICKS = 12;
/** A cart that left the deck keeps drifting this long (0.3 s) before the round is called. */
export const FALL_TICKS = 18;
/** The round guard: 45 s. */
export const ROUND_TICKS = 45 * 60;
/** Carts this close to the deck centre count as equal in the guard decision. */
export const DRAW_MARGIN = 3;

export const START_Y = 40;
export const DT = 1 / 60;
