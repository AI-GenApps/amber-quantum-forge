import type { Rng } from "@web-games/kit";
import type { Bot, BotLevel } from "../../bot/types";
import { clamp, degToRad } from "../../kits/aim/aim";
import { otherSeat, type Seat } from "../../match/seats";
import { POOL_CANDIDATES, POOL_ERROR, POOL_SIMULATED, POOL_THINK_TICKS } from "./constants";
import {
  actionFor,
  ballsOf,
  type Candidate,
  contactCandidates,
  gridSpots,
  hasPot,
  playOut,
  potCandidates,
  spotValue,
} from "./plan";
import { verdictOf } from "./shot";
import { isFreeSpot, nearestFreeSpot } from "./table";
import type { Ball, PoolAction, PoolView } from "./types";

/** Level 1 plays a random one of this many best shots, this often. */
const EASY_TOP = 5;
const EASY_RANDOM_CHANCE = 0.25;
const MARGINS: Readonly<Record<BotLevel, readonly number[]>> = {
  1: [1.5],
  2: [1.2, 1.7],
  3: [1.1, 1.4, 1.8],
};

/** A bell-shaped number in -1..1 from three uniform draws. */
const bell = (rng: Rng): number => (rng.next() + rng.next() + rng.next()) / 1.5 - 1;

/** The cheap geometric ordering with a little jitter so equal shots vary. */
const jittered = (list: readonly Candidate[], count: number, rng: Rng): Candidate[] =>
  list
    .map((c) => ({ c, key: c.rank + rng.float(0, 0.15) }))
    .sort((a, b) => b.key - a.key)
    .slice(0, count)
    .map((e) => e.c);

/** How a seat values the table after a shot played out on a copy. */
export const valueOfShot = (
  view: PoolView,
  played: { balls: readonly Ball[]; shot: Parameters<typeof verdictOf>[0] },
  level: BotLevel,
): number => {
  const seat = view.you;
  const verdict = verdictOf(played.shot, seat);
  if (verdict.black === "win") return 1000;
  if (verdict.black === "lose") return -1000;
  let value = 10 * verdict.own.length - 4 * verdict.rival.length;
  if (verdict.foul !== null) value -= 12;
  if (verdict.keep) value += 3;
  if (level >= 2 && verdict.foul === null) {
    const own = hasPot(played.balls, seat);
    if (verdict.keep) value += own ? 2.5 : 0;
    else if (level === 3) value += hasPot(played.balls, otherSeat(seat)) ? -4 : 2;
  }
  return value;
};

/** The shot the bot chooses at a level: considered, played out on a copy, scored, blurred. */
export const chooseShot = (view: PoolView, rng: Rng, level: BotLevel): Candidate => {
  const balls = ballsOf(view);
  const targets = view.legalFirst;
  const own = view.balls.filter((b) => b.group === "own" && !b.potted).length;
  const pots = potCandidates(balls, targets, MARGINS[level]);
  const rest = contactCandidates(balls, targets, level >= 2);
  const considered = jittered([...pots, ...rest], POOL_CANDIDATES[level], rng);
  const tried = jittered(considered, POOL_SIMULATED[level], rng);
  // nothing legal to hit (not reachable in a real game): a plain shot up the table
  if (tried.length === 0) return { ux: 0, uy: -1, power: 0.5, rank: 0 };
  const scored = tried.map((c) => ({
    c,
    value: valueOfShot(view, playOut(balls, c, own, rng), level),
  }));
  scored.sort((a, b) => b.value - a.value);
  const pool = level === 1 && rng.chance(EASY_RANDOM_CHANCE) ? scored.slice(0, EASY_TOP) : scored;
  return rng.pick(pool.slice(0, level === 1 ? EASY_TOP : 1)).c;
};

/** Blurs a shot by the level's error in direction and power; the result is always a real pull. */
export const blur = (c: Candidate, level: BotLevel, rng: Rng): Candidate => {
  const error = POOL_ERROR[level];
  const angle = Math.atan2(c.uy, c.ux) + bell(rng) * degToRad(error.angleDeg);
  const power = clamp(c.power + bell(rng) * error.power, 0.25, 1);
  return { ux: Math.cos(angle), uy: Math.sin(angle), power, rank: c.rank };
};

/** Where the bot puts the cue ball in hand: anywhere free at level 1, the best pot on elsewhere. */
export const chooseSpot = (view: PoolView, rng: Rng, level: BotLevel): { x: number; y: number } => {
  const balls = ballsOf(view);
  const spots = gridSpots(balls);
  if (spots.length === 0) return nearestFreeSpot(balls, 50, 140);
  if (level === 1) return rng.pick(spots);
  let best = spots[0] as (typeof spots)[number];
  let bestValue = Number.NEGATIVE_INFINITY;
  for (const spot of spots) {
    const value = spotValue(balls, view.you, spot.x, spot.y) + rng.float(0, 0.05);
    if (value > bestValue) {
      bestValue = value;
      best = spot;
    }
  }
  return isFreeSpot(balls, best.x, best.y) ? best : nearestFreeSpot(balls, best.x, best.y);
};

/**
 * Bot class H, a physics planner: it lists pot shots (cue ball to a ghost point behind a target,
 * target to a pocket), contact shots and banks, plays the best on a copy of the table with the
 * core's own physics, scores where everything settles and sends the winner as an ordinary pull
 * and release, like a finger. The level sets how many shots it considers, how far it looks ahead
 * and how much it blurs the shot. Make one per seat.
 */
export const createPoolBot = (): Bot<PoolView, PoolAction | null> => {
  let planned: {
    readonly shotNo: number;
    readonly action: PoolAction | null;
    readonly seat: Seat;
  } | null = null;
  let spot: { readonly shotNo: number; readonly x: number; readonly y: number } | null = null;
  return {
    pick(view, rng, level) {
      if (!view.yourTurn) return null;
      if (view.stage === "place") {
        if (view.stageAge < POOL_THINK_TICKS[level] / 2) return null;
        if (spot === null || spot.shotNo !== view.shotNo) {
          spot = { shotNo: view.shotNo, ...chooseSpot(view, rng, level) };
        }
        const cue = view.balls.find((b) => b.id === 0);
        const there = cue !== undefined && Math.hypot(cue.x - spot.x, cue.y - spot.y) < 1e-6;
        return there ? { type: "release" } : { type: "place", x: spot.x, y: spot.y };
      }
      if (view.stage !== "aim") return null;
      if (view.aim !== null) return { type: "release" };
      if (view.stageAge < POOL_THINK_TICKS[level]) return null;
      if (planned === null || planned.shotNo !== view.shotNo) {
        const action = actionFor(blur(chooseShot(view, rng, level), level, rng));
        planned = { shotNo: view.shotNo, action, seat: view.you };
      }
      return planned.action;
    },
    reset() {
      planned = null;
      spot = null;
    },
  };
};
