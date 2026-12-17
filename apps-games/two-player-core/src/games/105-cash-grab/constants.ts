import { MAX_POINTERS_PER_SEAT } from "../../input/pointers";

/**
 * The table in points. The state keeps everything in seat 1's frame: seat 1's safe at the bottom
 * (y = HEIGHT), seat 2's safe at the top (y = 0). A seat's own actions and its view are turned into
 * its own frame (own safe at the bottom), so one bot and one view serve both seats. The table is
 * symmetric under a half turn, so the mirror is exact.
 */
export const WIDTH = 360;
export const HEIGHT = 640;
export const HALF = HEIGHT / 2;

/** The safe mouth: a 90 by 60 zone at the seat's edge, centred across the table. */
export const MOUTH_WIDTH = 90;
export const MOUTH_DEPTH = 60;
export const MOUTH_LEFT = (WIDTH - MOUTH_WIDTH) / 2;
export const MOUTH_RIGHT = (WIDTH + MOUTH_WIDTH) / 2;
/** A piece pushed against the rival's mouth rests this far outside it. */
export const MOUTH_EDGE_GAP = 0.5;

export const COIN_SIZE = 36;
export const COIN_RADIUS = COIN_SIZE / 2;
export const NOTE_WIDTH = 48;
export const NOTE_HEIGHT = 72;
export const COIN_VALUE = 1;
export const NOTE_VALUE = 3;
/** Share of loot that is a coin; the rest are banknotes. */
export const COIN_SHARE = 0.6;
/** A finger hits a piece up to this far outside its drawing. */
export const HIT_PAD = 8;
/** A banknote lifts only while this many fingers of one seat are on it. */
export const NOTE_FINGERS = 2;
export const MAX_FINGERS = MAX_POINTERS_PER_SEAT;

/** A held piece follows its finger at up to this speed, in points per second. */
export const GRIP_SPEED = 700;
export const STEPS_PER_SECOND = 60;
export const GRIP_STEP = GRIP_SPEED / STEPS_PER_SECOND;

/** One round is 30 seconds of play. */
export const ROUND_TICKS = 30 * STEPS_PER_SECOND;

/** Loot shows up in the middle band, within this distance of the centre line. */
export const BAND = 110;
export const SIDE_MARGIN = 40;
export const MAX_LOOT = 8;
/** One piece every 0.9 s, give or take 0.25 s. */
export const SPAWN_STEPS = 54;
export const SPAWN_JITTER = 15;
export const FIRST_SPAWN = 30;
/** New loot keeps at least this far from every piece already on the table. */
export const SPAWN_GAP = 60;
export const SPAWN_TRIES = 12;
