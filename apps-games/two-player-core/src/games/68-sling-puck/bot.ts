import type { Rng } from "@web-games/kit";
import { createHeuristicBot, type ScoringModel } from "../../bot/heuristic";
import type { Bot, BotLevel } from "../../bot/types";
import { clamp, degToRad } from "../../kits/aim/aim";
import {
  GAP_LEFT,
  GAP_RIGHT,
  MID,
  PUCK_RADIUS,
  PULL_MAX,
  PULL_MIN,
  SLING_CANDIDATES,
  SLING_ERROR,
  SLING_THINK_TICKS,
  WIDTH,
} from "./constants";
import { slideOut } from "./rink";
import { acrossCount, launchFromPull } from "./rules";
import type { Puck, SlingAction, SlingView } from "./types";

/** A flick in the bot's own frame: which puck, and the pull vector. */
export interface Candidate {
  readonly puck: number;
  readonly dx: number;
  readonly dy: number;
}

/** Lines through the gap the bot aims along: x at the midline, kept clear of the bars. */
const GAP_AIMS = [44, 47, 50, 53, 56] as const;
/** Pull lengths as a share of the full pull. */
const POWERS = [0.18, 0.22, 0.3, 0.4, 0.55, 0.8] as const;
/** The sim steps 1/10 s at a time (two substeps) for up to 6 s: close to the real slide, much cheaper. */
const SIM = { dt: 1 / 10, substeps: 2 } as const;
const SIM_TICKS = 60;
/** A flick that lines a puck up with the gap is worth a little, scaled by how near the midline it is. */
const ALIGN_BONUS = 0.3;
/** Level 3 counts a rival puck knocked back this much extra. */
const KNOCK_BONUS = 0.5;
/** Level 1 picks a random one of this many best candidates, this often. */
const EASY_TOP = 10;
const EASY_RANDOM_CHANCE = 0.25;

/** Own pucks (in the bot's frame, owner "p1") and the rival's (owner "p2") from the view. */
export const puckModel = (view: SlingView): Puck[] =>
  view.pucks.map((p) => ({
    id: p.id,
    owner: p.own ? "p1" : "p2",
    x: p.x,
    y: p.y,
    vx: 0,
    vy: 0,
  }));

/** Every flick worth considering: each puck not yet across aimed through the gap, directly or off a side wall. */
export const allCandidates = (view: SlingView, banks: boolean): Candidate[] => {
  const out: Candidate[] = [];
  for (const puck of view.pucks) {
    if (!puck.own || puck.across) continue;
    for (const gap of GAP_AIMS) {
      const images = banks ? [gap, -gap, 2 * WIDTH - gap] : [gap];
      for (const tx of images) {
        const length = Math.hypot(tx - puck.x, MID - puck.y) || 1;
        for (const share of POWERS) {
          const pull = share * PULL_MAX;
          out.push({
            puck: puck.id,
            dx: ((puck.x - tx) / length) * pull,
            dy: ((puck.y - MID) / length) * pull,
          });
        }
      }
    }
  }
  return out;
};

/** A seeded partial shuffle: the first `count` of a fresh random order. */
const sample = <T>(items: readonly T[], count: number, rng: Rng): T[] => {
  const pool = [...items];
  const n = Math.min(count, pool.length);
  for (let i = 0; i < n; i += 1) {
    const j = i + Math.floor(rng.next() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j] as T, pool[i] as T];
  }
  return pool.slice(0, n);
};

/** How the bot values the pucks as they lie after a flick. */
export const scoreAfter = (before: SlingView, after: readonly Puck[], level: BotLevel): number => {
  const own = acrossCount(after, "p1");
  const rival = acrossCount(after, "p2");
  const rivalBefore = before.across[before.you === "p1" ? "p2" : "p1"];
  let value = own - rival;
  for (const puck of after) {
    if (puck.owner !== "p1" || puck.y < MID) continue;
    const lined = puck.x > GAP_LEFT + PUCK_RADIUS - 2 && puck.x < GAP_RIGHT - PUCK_RADIUS + 2;
    if (lined) value += ALIGN_BONUS * (1 - (puck.y - MID) / MID);
  }
  if (level === 3) value += KNOCK_BONUS * Math.max(0, rivalBefore - rival);
  return value;
};

/** The pucks after a flick, played on a copy with the core's own physics. */
export const tryFlick = (view: SlingView, candidate: Candidate, rng: Rng): Puck[] => {
  const launch = launchFromPull(candidate.dx, candidate.dy);
  const pucks = puckModel(view).map((p) =>
    p.id === candidate.puck && launch !== null ? { ...p, vx: launch.vx, vy: launch.vy } : p,
  );
  return slideOut(pucks, rng, SIM_TICKS, SIM);
};

/** A bell-shaped number in -1..1, from three uniform draws. */
const bell = (rng: Rng): number => (rng.next() + rng.next() + rng.next()) / 1.5 - 1;

/** Blurs a pull by the level's error in direction and power; the result is always a real pull. */
export const blurPull = (c: Candidate, level: BotLevel, rng: Rng): Candidate => {
  const error = SLING_ERROR[level];
  const length = Math.hypot(c.dx, c.dy);
  const angle = Math.atan2(c.dy, c.dx) + bell(rng) * degToRad(error.angleDeg);
  const power = clamp(length / PULL_MAX + bell(rng) * error.power, (PULL_MIN + 1) / PULL_MAX, 1);
  return {
    puck: c.puck,
    dx: Math.cos(angle) * power * PULL_MAX,
    dy: Math.sin(angle) * power * PULL_MAX,
  };
};

/**
 * Heuristic bot (class M). It considers a number of flicks per level (own puck, direction through
 * the gap, power; level 2 and 3 add bank shots), plays each on a copy of the rink, scores the
 * result and sends the best as a pull and a release, like a finger. Make one per seat.
 */
export const createSlingBot = (): Bot<SlingView, SlingAction | null> => {
  let planned: { readonly flickNo: number; readonly action: SlingAction } | null = null;

  const pickers = ([1, 2, 3] as const).map((level) => {
    let scores = new Map<Candidate, number>();
    let current: SlingView | null = null;
    let sim: Rng | null = null;
    const scoreOf = (view: SlingView, c: Candidate): number => {
      const known = scores.get(c);
      if (known !== undefined) return known;
      const value = scoreAfter(view, tryFlick(view, c, sim as Rng), level);
      scores.set(c, value);
      return value;
    };
    const model: ScoringModel<SlingView, Candidate> = {
      candidates(view, rng) {
        scores = new Map();
        current = view;
        sim = rng;
        const considered = sample(allCandidates(view, level > 1), SLING_CANDIDATES[level], rng);
        if (level !== 1 || !rng.chance(EASY_RANDOM_CHANCE)) return considered;
        const ranked = [...considered].sort((a, b) => scoreOf(view, b) - scoreOf(view, a));
        return [rng.pick(ranked.slice(0, EASY_TOP))];
      },
      score: (view, c) => scoreOf(current ?? view, c),
    };
    const none = { noise: 0, random: 0 };
    return createHeuristicBot(model, { 1: none, 2: none, 3: none });
  });

  const plan = (view: SlingView, rng: Rng, level: BotLevel): SlingAction => {
    const picker = pickers[level - 1] as (typeof pickers)[number];
    const best = blurPull(picker.pick(view, rng, level), level, rng);
    return { type: "aim", puck: best.puck, dx: best.dx, dy: best.dy };
  };

  return {
    pick(view, rng, level) {
      if (!view.yourTurn || view.stage !== "aim") return null;
      if (view.held !== null) return { type: "release" };
      if (view.stageAge < SLING_THINK_TICKS[level]) return null;
      if (planned === null || planned.flickNo !== view.flickNo) {
        planned = { flickNo: view.flickNo, action: plan(view, rng, level) };
      }
      return planned.action;
    },
    reset() {
      planned = null;
    },
  };
};

export const slingBot = createSlingBot();
