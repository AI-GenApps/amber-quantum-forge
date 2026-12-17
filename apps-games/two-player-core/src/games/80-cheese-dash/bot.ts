import type { Rng } from "@web-games/kit";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { angleDiff } from "./mice";
import { bearingTo, cornerAround, crossesStrip, escapePoint, inStrip, stripOf } from "./nav";
import type { Cheese, CheeseAction, CheeseView, PawView } from "./types";

export interface CheeseBotLevel {
  /** Runs while the heading error is within this many degrees. */
  readonly tolerance: number;
  /** Steps it waits before it lets go of the press when the heading is off. */
  readonly releaseDelay: number;
  /** Steps after first seeing a paw before it reacts to it. */
  readonly pawReact: number;
  /** Chance each time it wants to start running that it skips the press for half a second. */
  readonly lapse: number;
  /** It ignores a paw when the cheese is nearer than this. */
  readonly ignorePawWithin: number;
  /** Whether it plans a path round a paw strip before it is inside one. */
  readonly routes: boolean;
}

/** Easy 0.3 s late release, 0.7 s paw reaction; hard 8 steps (the floor) and 12 steps. */
export const CHEESE_BOT_LEVELS: LevelTable<CheeseBotLevel> = {
  1: {
    tolerance: 25,
    releaseDelay: 18,
    pawReact: 42,
    lapse: 0.1,
    ignorePawWithin: 80,
    routes: false,
  },
  2: {
    tolerance: 14,
    releaseDelay: 11,
    pawReact: 21,
    lapse: 0.03,
    ignorePawWithin: 0,
    routes: false,
  },
  3: { tolerance: 8, releaseDelay: 8, pawReact: 12, lapse: 0, ignorePawWithin: 0, routes: true },
};

const LAPSE_STEPS = 30;
/** A paw this close to gone no longer matters. */
const PAW_DONE = 12;

const distance = (from: Cheese, to: Cheese): number => Math.hypot(to.x - from.x, to.y - from.y);

/** Where the mouse should head: the cheese, or a way out of / round a paw strip it has noticed. */
const chooseTarget = (
  view: CheeseView,
  known: readonly PawView[],
  level: CheeseBotLevel,
): Cheese | null => {
  const me = view.mice[view.you];
  const cheese = view.cheese;
  const strips = known.filter((paw) => paw.remaining > PAW_DONE).map(stripOf);
  const nearCheese = cheese !== null && distance(me, cheese) < level.ignorePawWithin;
  if (!nearCheese) {
    const inside = strips.find((strip) => inStrip(me, strip));
    if (inside) return escapePoint(me, inside);
  }
  if (cheese === null) return null;
  if (level.routes) {
    const blocking = strips.find(
      (strip) => !inStrip(cheese, strip) && crossesStrip(me, cheese, strip),
    );
    if (blocking) return cornerAround(me, cheese, blocking);
  }
  return cheese;
};

/**
 * Bot class E: a scripted runner. Each step it turns the target into a press or a release, through
 * the same `press` action a finger makes: run while the heading error is small, let go (after a
 * level-dependent delay) when it is not, so the mouse turns. It reads only its view, notices a paw
 * a level-dependent time after the paw first shows, and then steps out of or round the paw strip.
 * The schedule lives in a closure, so each seat needs its own instance; the runner calls `reset`
 * at the start of every round.
 */
export const createCheeseBot = (
  levels: LevelTable<CheeseBotLevel> = CHEESE_BOT_LEVELS,
): Bot<CheeseView, CheeseAction | null> => {
  const firstSeen = new Map<number, number>();
  let releaseSince: number | null = null;
  let lapseUntil = -1;
  return {
    reset() {
      firstSeen.clear();
      releaseSince = null;
      lapseUntil = -1;
    },
    pick(view: CheeseView, rng: Rng, level: BotLevel): CheeseAction | null {
      if (view.winner !== null) return null;
      const setting = levels[level];
      const now = view.tick;
      const ids = new Set(view.paws.map((paw) => paw.id));
      for (const id of [...firstSeen.keys()]) if (!ids.has(id)) firstSeen.delete(id);
      for (const paw of view.paws) if (!firstSeen.has(paw.id)) firstSeen.set(paw.id, now);
      const known = view.paws.filter(
        (paw) => now - (firstSeen.get(paw.id) ?? now) >= setting.pawReact,
      );
      const me = view.mice[view.you];
      if (me.dazed > 0) return null;
      const target = chooseTarget(view, known, setting);
      let want = false;
      if (target !== null) {
        const err = Math.abs(angleDiff(me.heading, bearingTo(me, target)));
        want = err <= setting.tolerance;
      }
      if (want && !me.pressed && now !== lapseUntil) {
        if (now < lapseUntil) want = false;
        else if (rng.chance(setting.lapse)) {
          lapseUntil = now + LAPSE_STEPS;
          want = false;
        }
      }
      if (want === me.pressed) {
        releaseSince = null;
        return null;
      }
      if (!want) {
        releaseSince ??= now;
        if (now - releaseSince < setting.releaseDelay) return null;
      }
      releaseSince = null;
      return { type: "press", down: want };
    },
  };
};
