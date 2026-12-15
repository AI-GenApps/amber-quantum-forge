import type { Rng } from "@web-games/kit";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { SLIDE_DECEL } from "./constants";
import type { BirdView, IceAction, IceView, Vec } from "./types";
import { add, closestOnSegment, dot, len, scale, sub, unit } from "./vec";

export interface Profile {
  /** The bot only goes for a fish it has seen for this many steps; never below 8. */
  readonly delay: number;
  readonly noise: number;
  /** Stick length while walking (1 is a full push). */
  readonly power: number;
  /** Steps the bot stands still after taking a fish, before it picks the next. */
  readonly pauseAfterFish: number;
  /** Extra room kept around the hole's rim, in units. */
  readonly margin: number;
  /** Chance per trip that the bot walks straight past the hole without checking. */
  readonly careless: number;
  /** Coasts on a slide to cover distance (needs a clear path). */
  readonly slides: boolean;
  /** Cosine of the largest angle between its heading and the fish for a slide to start. */
  readonly slideAlign: number;
  readonly choice: "nearest" | "balanced" | "contest";
  readonly shoves: boolean;
}

export const PROFILES: LevelTable<Profile> = {
  1: {
    delay: 21,
    noise: 0.15,
    power: 0.75,
    pauseAfterFish: 30,
    margin: 0,
    careless: 0.2,
    slides: false,
    slideAlign: 1,
    choice: "nearest",
    shoves: false,
  },
  2: {
    delay: 12,
    noise: 0.07,
    power: 0.92,
    pauseAfterFish: 10,
    margin: 6,
    careless: 0,
    slides: true,
    slideAlign: 0.966,
    choice: "balanced",
    shoves: false,
  },
  3: {
    delay: 8,
    noise: 0.02,
    power: 1,
    pauseAfterFish: 0,
    margin: 12,
    careless: 0,
    slides: true,
    slideAlign: 0.99,
    choice: "contest",
    shoves: true,
  },
};

const WOBBLE_EVERY = 10;
const RESEND = 0.12;
const MIN_SLIDE_SPEED = 26;
const SLIDING_SPEED = 3;
const FISH_REACH = 4;
const SHOVE_RANGE = 36;
const SHOVE_HOLE_ZONE = 45;

/** Distance a bird travels while it slides to a stop. */
export const slideDistance = (speed: number): number => (speed * speed) / (2 * SLIDE_DECEL);

const speedOf = (bird: BirdView): number => Math.hypot(bird.vx, bird.vy);

/** Where to walk: the target, bent around the hole when the straight path would clip it. */
export const detour = (own: Vec, target: Vec, hole: Vec, clearance: number): Vec => {
  const nearest = closestOnSegment(own, target, hole);
  if (len(sub(nearest, hole)) >= clearance) return target;
  const away = sub(nearest, hole);
  const side =
    len(away) < 1e-6 ? unit({ x: -(target.y - own.y), y: target.x - own.x }) : unit(away);
  return add(hole, scale(side, clearance + 4));
};

/** The stick for a world-frame direction: the view has y down, the stick has y toward the far side. */
const stickFor = (from: Vec, to: Vec, wobble: Vec, power: number): Vec => {
  const dir = unit(sub(to, from));
  const mixed = unit({ x: dir.x + wobble.x, y: dir.y + wobble.y });
  return { x: mixed.x * power, y: -mixed.y * power };
};

const pickFish = (profile: Profile, view: IceView, known: readonly Vec[]): Vec => {
  const own = (f: Vec) => len(sub(f, view.own));
  const rival = (f: Vec) => len(sub(f, view.rival));
  const best = (score: (f: Vec) => number, from: readonly Vec[]): Vec => {
    let top = from[0] as Vec;
    for (const f of from) if (score(f) < score(top)) top = f;
    return top;
  };
  if (profile.choice === "nearest") return best(own, known);
  if (profile.choice === "balanced") return best((f) => own(f) - 0.5 * rival(f), known);
  const safe = known.filter((f) => own(f) + 6 < rival(f));
  return safe.length > 0 ? best(own, safe) : best((f) => own(f) - rival(f), known);
};

/** Level 3 only: when the rival sits between the bot and the hole in a line, charge it. */
export const shoveTarget = (view: IceView, clearance: number): Vec | null => {
  const { own, rival, hole } = view;
  if (rival.out > 0 || rival.immune > 0) return null;
  const gap = len(sub(rival, own));
  if (gap > SHOVE_RANGE || len(sub(rival, hole)) > SHOVE_HOLE_ZONE) return null;
  const push = unit(sub(hole, rival));
  const lined = dot(unit(sub(rival, own)), push) > 0.9;
  const safe =
    len(sub(own, hole)) > len(sub(rival, hole)) + 10 && len(sub(own, hole)) > clearance + 12;
  return lined && safe ? { x: rival.x, y: rival.y } : null;
};

/**
 * Bot class E: a scripted fish chaser with a reaction delay. A fish only counts once it has been
 * on the ice `delay` steps, so a fresh one gets a late answer. It sends the same `steer` and
 * `release` a thumb would and reads only its own view. The memory lives in a closure: give each
 * seat its own instance; the runner calls `reset` at the start of every round.
 */
export const createIceBot = (): Bot<IceView, IceAction | null> => {
  let firstSeen = new Map<string, number>();
  let wobble: Vec = { x: 0, y: 0 };
  let wobbleAt = -1;
  let careless = false;
  let targetKey = "";
  let lastCount = 0;
  let restUntil = -1;
  const key = (f: Vec): string => `${f.x.toFixed(3)},${f.y.toFixed(3)}`;
  const refreshWobble = (now: number, noise: number, rng: Rng): void => {
    if (now < wobbleAt) return;
    wobbleAt = now + WOBBLE_EVERY;
    wobble = { x: rng.float(-noise, noise), y: rng.float(-noise, noise) };
  };
  const walk = (view: IceView, aim: Vec, power: number): IceAction | null => {
    const stick = stickFor(view.own, aim, wobble, power);
    const same = Math.hypot(stick.x - view.own.stick.x, stick.y - view.own.stick.y) <= RESEND;
    return view.own.held && same ? null : { type: "steer", seat: view.you, x: stick.x, y: stick.y };
  };
  const stop = (view: IceView): IceAction | null =>
    view.own.held ? { type: "release", seat: view.you } : null;
  return {
    reset() {
      firstSeen = new Map();
      wobble = { x: 0, y: 0 };
      wobbleAt = -1;
      careless = false;
      targetKey = "";
      lastCount = 0;
      restUntil = -1;
    },
    pick(view, rng, level: BotLevel) {
      if (view.winner !== null || view.own.out > 0) return null;
      const profile = PROFILES[level];
      const now = view.tick;
      const seen = new Map<string, number>();
      for (const f of view.fish) seen.set(key(f), firstSeen.get(key(f)) ?? now);
      firstSeen = seen;
      const known = view.fish.filter((f) => now - (seen.get(key(f)) ?? now) >= profile.delay);
      refreshWobble(now, profile.noise, rng);
      if (view.count.own > lastCount) restUntil = now + profile.pauseAfterFish;
      lastCount = view.count.own;
      const clearance = view.hole.r + profile.margin;
      const toHole = len(sub(view.own, view.hole));
      if (profile.margin > 0 && toHole < clearance) {
        const away = add(view.hole, scale(unit(sub(view.own, view.hole)), clearance + 6));
        return walk(view, away, 1);
      }
      const shove = profile.shoves ? shoveTarget(view, clearance) : null;
      if (shove !== null) return walk(view, shove, 1);
      if (known.length === 0 || now < restUntil) return stop(view);
      const target = pickFish(profile, view, known);
      if (key(target) !== targetKey) {
        targetKey = key(target);
        careless = rng.chance(profile.careless);
      }
      const speed = speedOf(view.own);
      const heading = unit({ x: view.own.vx, y: view.own.vy });
      const reach = slideDistance(speed);
      const runway = add(view.own, scale(heading, reach));
      const runwayClear =
        len(sub(closestOnSegment(view.own, runway, view.hole), view.hole)) >= clearance;
      if (profile.slides && !view.own.held && speed > SLIDING_SPEED) {
        const onTarget = len(sub(closestOnSegment(view.own, runway, target), target)) < FISH_REACH;
        if (runwayClear && onTarget) return null;
      }
      const aim = careless ? target : detour(view.own, target, view.hole, clearance);
      const lined = dot(heading, unit(sub(aim, view.own))) >= profile.slideAlign;
      const coast =
        profile.slides &&
        view.own.held &&
        speed >= MIN_SLIDE_SPEED &&
        aim === target &&
        lined &&
        runwayClear &&
        len(sub(target, view.own)) <= reach;
      return coast ? stop(view) : walk(view, aim, profile.power);
    },
  };
};
