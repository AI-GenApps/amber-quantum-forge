import type { BotLevel, LevelTable } from "../../bot/types";
import {
  CATCH_R,
  CONE_HALF,
  CONE_LEN,
  COP_R,
  COP_SPEED,
  ROBBER_R,
  ROBBER_SLOWED,
  ROBBER_SPEED,
  ROOM_H,
  ROOM_W,
  TURN_PER_STEP,
} from "./constants";
import { blockedByPlant, distance, foldAngle, inCone, moveActor } from "./motion";
import type { ChaseView, Vec } from "./types";

/** What each level looks ahead at, in steps, and how much it knows. */
export interface Look {
  /** Steps the heading is projected forward. */
  readonly ticks: number;
  /** The robber ignores the cop until it is this close (units). */
  readonly notice: number;
  /** The robber wants its closest approach to the cop to stay above this (units). */
  readonly safe: number;
  /** The cop leads the robber by this many steps (0 = aims at where it is). */
  readonly lead: number;
  /** Uses the plants as cover, and avoids the cone. */
  readonly careful: boolean;
  /** Plans ahead: the cone turning, risky coins only late, herding. */
  readonly planner: boolean;
}

export const LOOK: LevelTable<Look> = {
  1: { ticks: 15, notice: 14, safe: 0, lead: 0, careful: false, planner: false },
  2: { ticks: 45, notice: 60, safe: 22, lead: 24, careful: true, planner: false },
  3: { ticks: 90, notice: 80, safe: 28, lead: 24, careful: true, planner: true },
};

/** Late in a leg the hard robber banks risky coins: this many steps from the end. */
export const RISKY_FROM = 300;

const unit = (from: Vec, to: Vec): Vec => {
  const d = distance(from, to);
  return d < 1e-9 ? { x: 0, y: 0 } : { x: (to.x - from.x) / d, y: (to.y - from.y) / d };
};

/** Where a mover ends up after `ticks` steps along `dir` (the room's plants and walls apply). */
export const project = (at: Vec, dir: Vec, speed: number, r: number, ticks: number): Vec => {
  let p = at;
  const bite = Math.max(1, Math.round(ticks / 3));
  for (let done = 0; done < ticks; done += bite) {
    p = moveActor(p, dir, speed, r, Math.min(bite, ticks - done));
  }
  return p;
};

const nearestCoin = (view: ChaseView, from: Vec): Vec | null => {
  let best: Vec | null = null;
  let bestD = Number.POSITIVE_INFINITY;
  for (const coin of view.coins) {
    const d = distance(from, coin);
    if (d < bestD) {
      best = coin;
      bestD = d;
    }
  }
  return best;
};

/** The coin a robber goes for: near, and, for the careful levels, not guarded by the cop. */
export const chooseCoin = (view: ChaseView, look: Look): Vec | null => {
  const risky = view.legTicksLeft < RISKY_FROM;
  let best: Vec | null = null;
  let bestCost = Number.POSITIVE_INFINITY;
  for (const coin of view.coins) {
    const guard =
      look.careful && !(look.planner && risky) ? Math.max(0, 45 - distance(view.rival, coin)) : 0;
    const cost = distance(view.me, coin) + guard * 0.9;
    if (cost < bestCost) {
      best = coin;
      bestCost = cost;
    }
  }
  return best;
};

/** What the robber expects over the next half second if it holds `dir` and the cop runs straight at it. */
const flee = (
  view: ChaseView,
  dir: Vec,
  look: Look,
): {
  me: Vec;
  cop: Vec;
  closest: number;
  /** Share of the look-ahead left when the cop gets the robber (0 to 1), or 0 when it does not. */
  doomed: number;
} => {
  const chunks = look.planner ? 10 : 6;
  const bite = Math.max(1, Math.round(look.ticks / chunks));
  let me: Vec = view.me;
  let cop: Vec = view.rival;
  let closest = distance(me, cop);
  let doomed = 0;
  for (let i = 0; i < chunks; i += 1) {
    const slowed = look.careful && distance(me, cop) < CONE_LEN * (look.planner ? 1.1 : 0.9);
    me = moveActor(me, dir, slowed ? ROBBER_SLOWED : ROBBER_SPEED, ROBBER_R, bite);
    cop = moveActor(cop, unit(cop, me), COP_SPEED, COP_R, bite);
    closest = Math.min(closest, distance(me, cop));
    if (doomed === 0 && distance(me, cop) < CATCH_R + 3) doomed = (chunks - i) / chunks;
  }
  return { me, cop, closest, doomed };
};

const robberValue = (view: ChaseView, dir: Vec, look: Look): number => {
  const target = chooseCoin(view, look);
  const gap = distance(view.me, view.rival);
  if (!look.careful) {
    const me = project(view.me, dir, ROBBER_SPEED, ROBBER_R, look.ticks);
    let value = target === null ? 0 : distance(view.me, target) - distance(me, target);
    if (gap > look.notice) return value;
    const cop = project(view.rival, unit(view.rival, me), COP_SPEED, COP_R, look.ticks);
    value += (distance(me, cop) - gap) * 1.2;
    return distance(me, cop) < CATCH_R + 4 ? value - 120 : value;
  }
  const { me, cop, closest, doomed } = flee(view, dir, look);
  let value = target === null ? 0 : distance(view.me, target) - distance(me, target);
  // Stay clear of the cop's reach: the nearer it can get, the more that outweighs a coin.
  value -= Math.max(0, look.safe - closest) * 2.5;
  // Being caught is bad, and the sooner the worse.
  if (doomed > 0) value -= 200 + doomed * 160;
  // A corner is a trap: stay in the open.
  const wall = Math.min(me.x, ROOM_W - me.x, me.y, ROOM_H - me.y);
  value -= Math.max(0, 22 - wall) * (gap < look.notice ? 1.5 : 0);
  let aim = view.cone.aim;
  if (look.planner) {
    const want = Math.atan2(me.y - view.rival.y, me.x - view.rival.x);
    const turn = Math.min(Math.abs(foldAngle(want - aim)), TURN_PER_STEP * look.ticks);
    aim += Math.sign(foldAngle(want - aim)) * turn;
  }
  if (inCone(view.rival, aim, me, CONE_HALF, CONE_LEN)) value -= 14;
  if (gap < 50 && blockedByPlant(me, cop)) value += 10;
  return value;
};

/** Where the cop aims: the robber, led by its velocity; the planner herds it away from coins. */
const copTarget = (view: ChaseView, look: Look): Vec => {
  const lead = look.lead / 60;
  const ahead = { x: view.rival.x + view.rival.vx * lead, y: view.rival.y + view.rival.vy * lead };
  if (!look.planner) return ahead;
  const coin = nearestCoin(view, view.rival);
  if (coin === null || distance(view.me, view.rival) < 30) return ahead;
  // Stand between the robber and the coin it wants.
  const cut = unit(view.rival, coin);
  return { x: ahead.x + cut.x * 12, y: ahead.y + cut.y * 12 };
};

const copValue = (view: ChaseView, dir: Vec, look: Look): number => {
  const me = project(view.me, dir, COP_SPEED, COP_R, look.ticks);
  const target = copTarget(view, look);
  let value = distance(view.me, target) - distance(me, target);
  if (look.careful) {
    const want = Math.atan2(view.rival.y - me.y, view.rival.x - me.x);
    if (Math.abs(foldAngle(want - Math.atan2(dir.y, dir.x))) < CONE_HALF) value += 2;
  }
  return value;
};

/** How good it is to head along `dir` (a unit vector in the seat's frame, y down) from this view. */
export const valueOfHeading = (view: ChaseView, dir: Vec, level: BotLevel): number => {
  const look = LOOK[level];
  return view.role === "robber" ? robberValue(view, dir, look) : copValue(view, dir, look);
};
