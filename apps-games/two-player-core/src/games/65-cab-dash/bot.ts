import type { Rng } from "@web-games/kit";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { CAB_LENGTH, CAR_LENGTH, JUMP_TICKS, LANES, STEPS_PER_SECOND } from "./constants";
import type { CabAction, CabView, RowView, SwipeDir } from "./types";

/** How one level drives. Times are fixed steps (60 a second). */
export interface Profile {
  /** The bot acts on a row this many steps after it first sees it; never below 8. */
  readonly delay: number;
  /** How many upcoming rows the bot looks at. */
  readonly horizon: number;
  /** Chance of ignoring a row (it clips a car if the row blocks its lane). */
  readonly clip: number;
  /** Chance that a lane swipe goes the wrong way. */
  readonly wrongWay: number;
  readonly jumps: boolean;
  /** Weighs the next row's free lane when choosing where to go. */
  readonly lookahead: boolean;
}

export const PROFILES: LevelTable<Profile> = {
  1: { delay: 21, horizon: 2, clip: 0.12, wrongWay: 0.03, jumps: false, lookahead: false },
  2: { delay: 12, horizon: 3, clip: 0.04, wrongWay: 0, jumps: true, lookahead: false },
  3: { delay: 8, horizon: 3, clip: 0.01, wrongWay: 0, jumps: true, lookahead: true },
};

const FLIGHT_SECONDS = JUMP_TICKS / STEPS_PER_SECOND;
/** A landing needs the cab's whole length clear of the car it jumped: cab plus car length. */
const LANDING_GAP = CAR_LENGTH + CAB_LENGTH;
/** A jump started closer than this to a row is too late. */
const JUMP_LATE = 0.8;
const JUMP_SPARE = 1;

const lanesOf = (): readonly number[] => Array.from({ length: LANES }, (_, lane) => lane);

/** The farthest a jump can start from a row and still land beyond it. */
export const jumpReach = (speed: number): number =>
  speed * FLIGHT_SECONDS - LANDING_GAP - JUMP_SPARE;

/** True when a jump over `row` is possible now and lands clear of the row after it. */
export const canJump = (
  view: CabView,
  row: RowView,
  next: RowView | undefined,
  lane: number,
): boolean => {
  const { own } = view;
  if (own.air > 0 || own.rest > 0 || own.stumble > 0 || jumpReach(own.speed) < 3) return false;
  // Landing is at most speed * flight time past the row: the next row's car must be further off.
  const gap = next === undefined ? Number.POSITIVE_INFINITY : next.dist - row.dist;
  return !(next?.lanes.includes(lane) && gap < own.speed * FLIGHT_SECONDS + JUMP_SPARE);
};

interface Plan {
  readonly seenAt: number;
  readonly ignore: boolean;
  done: boolean;
  jumping: boolean;
}

/** The lane the cab will be in once the swipes already sent have played out. */
export const predictedLane = (view: CabView): number => {
  const { lane, queued } = view.own;
  const target = lane + (queued ?? 0);
  return target >= 0 && target < LANES ? target : lane;
};

/** The swipes that take the cab from `from` to `to`. */
export const swipesTo = (from: number, to: number): SwipeDir[] =>
  Array.from({ length: Math.abs(to - from) }, () => (to > from ? "right" : "left"));

/**
 * Bot class E: a scripted driver with a reaction delay. A row of cars counts only once the bot
 * has seen it for `delay` steps; then it swipes to a free lane or, at levels 2 and 3, jumps. It
 * sends the same `swipe` a thumb would and reads only its own view (its own road, the rival's
 * distance). The memory lives in a closure: give each seat its own instance; the runner calls
 * `reset` at the start of every round.
 */
export const createCabBot = (): Bot<CabView, CabAction | null> => {
  let plans = new Map<number, Plan>();
  let outbox: SwipeDir[] = [];
  const keyOf = (view: CabView, row: RowView): number =>
    Math.round((view.own.distance + row.dist) * 100);
  const track = (view: CabView, profile: Profile, rng: Rng): void => {
    const seen = new Map<number, Plan>();
    for (const row of view.rows.slice(0, profile.horizon)) {
      const key = keyOf(view, row);
      seen.set(
        key,
        plans.get(key) ?? {
          seenAt: view.tick,
          ignore: rng.chance(profile.clip),
          done: false,
          jumping: false,
        },
      );
    }
    plans = seen;
  };
  const send = (view: CabView, dir: SwipeDir, rng: Rng, profile: Profile): CabAction => {
    const wrong = dir === "left" ? "right" : "left";
    const lane = predictedLane(view);
    // Only a lane swipe can go the wrong way, and never off the road.
    const offRoad = (wrong === "left" && lane === 0) || (wrong === "right" && lane === LANES - 1);
    const flip = dir !== "up" && !offRoad && rng.chance(profile.wrongWay);
    const chosen = flip ? wrong : dir;
    return { type: "swipe", seat: view.you, dir: chosen };
  };
  /** Where to go for a blocked row: the free lane with the least cost, or a jump. */
  const choose = (
    view: CabView,
    profile: Profile,
    row: RowView,
    next: RowView | undefined,
    lane: number,
  ): "jump" | number => {
    const free = lanesOf().filter((candidate) => !row.lanes.includes(candidate));
    const cost = (candidate: number): number =>
      Math.abs(candidate - lane) + (profile.lookahead && next?.lanes.includes(candidate) ? 1.5 : 0);
    let best = free[0] ?? lane;
    for (const candidate of free) if (cost(candidate) < cost(best)) best = candidate;
    if (!profile.jumps || !canJump(view, row, next, lane)) return best;
    const jumpCost = profile.lookahead ? 1.2 : 1.5;
    const far = Math.abs(best - lane) >= 2;
    return (profile.lookahead ? jumpCost < cost(best) : far) ? "jump" : best;
  };
  return {
    reset() {
      plans = new Map();
      outbox = [];
    },
    pick(view, rng, level: BotLevel) {
      if (view.winner !== null) return null;
      const profile = PROFILES[level];
      track(view, profile, rng);
      const { own } = view;
      if (own.stumble > 0 || own.air > 0) return null;
      const queued = outbox[0];
      if (queued !== undefined && own.queued === null) {
        outbox = outbox.slice(1);
        return send(view, queued, rng, profile);
      }
      if (queued !== undefined) return null;
      // Only the nearest row is acted on: a swipe made for a farther row could steer the cab into
      // the cars of this one. The farther rows only start their reaction clock early.
      const row = view.rows[0];
      const plan = row === undefined ? undefined : plans.get(keyOf(view, row));
      if (row === undefined || plan === undefined || plan.done) return null;
      if (view.tick < plan.seenAt + profile.delay) return null;
      const lane = predictedLane(view);
      if (plan.ignore || !row.lanes.includes(lane)) {
        plan.done = true;
        return null;
      }
      const next = view.rows[1];
      const choice = plan.jumping ? "jump" : choose(view, profile, row, next, lane);
      if (choice === "jump") {
        plan.jumping = true;
        if (row.dist < JUMP_LATE) plan.done = true;
        else if (row.dist <= jumpReach(own.speed) && canJump(view, row, next, lane)) {
          plan.done = true;
          return send(view, "up", rng, profile);
        }
        return null;
      }
      plan.done = true;
      const [first, ...rest] = swipesTo(lane, choice);
      outbox = rest;
      return first === undefined ? null : send(view, first, rng, profile);
    },
  };
};
