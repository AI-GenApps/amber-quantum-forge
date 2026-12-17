import type { Rng } from "@web-games/kit";
import { createReactorBot, type ReactionLevel } from "../../bot/reactor";
import type { Bot, LevelTable } from "../../bot/types";
import { ARROW_STEP, LANE_WIDTH, LOAD_STEPS, ROWS, STEPS_PER_SECOND } from "./constants";
import { predictX } from "./schedule";
import type { BowAction, BowView, Disc } from "./types";

/** How one level plays. Speeds are lane points a second; jitter is a bow position error in points. */
export interface BowLevel {
  /** How fast the bot slides its bow. */
  readonly moveSpeed: number;
  /** Share the bot misjudges disc speed by, per shot (uniform either way). */
  readonly speedError: number;
  /** Extra bow position error per shot, in points (uniform either way). */
  readonly jitter: number;
  /** The bot releases when the bow is within this many points of the aim. */
  readonly tolerance: number;
  /** Gold choice: "never" picks the nearest disc, "near" takes gold within `reach`, "always" takes it. */
  readonly gold: "never" | "near" | "always";
  /** How far from the bow a gold disc may be for "near", in points. */
  readonly reach: number;
  /** Start the next draw while the last arrow still flies and reloads. */
  readonly earlyDraw: boolean;
}

export const BOW_LEVELS: LevelTable<BowLevel> = {
  1: {
    moveSpeed: 250,
    speedError: 0.3,
    jitter: 95,
    tolerance: 4,
    gold: "never",
    reach: 0,
    earlyDraw: false,
  },
  2: {
    moveSpeed: 350,
    speedError: 0.12,
    jitter: 46,
    tolerance: 3,
    gold: "near",
    reach: 150,
    earlyDraw: false,
  },
  3: {
    moveSpeed: 450,
    speedError: 0.05,
    jitter: 31,
    tolerance: 2,
    gold: "always",
    reach: LANE_WIDTH,
    earlyDraw: true,
  },
};

/**
 * Time between shots, through the reactor kit: about 0.4 s for easy and medium and the
 * kit's 8 step floor for hard.
 */
export const BOW_REACTION: LevelTable<ReactionLevel> = {
  1: { meanTicks: 24, spreadTicks: 8, lapse: 0.1 },
  2: { meanTicks: 24, spreadTicks: 6, lapse: 0.04 },
  3: { meanTicks: 8, spreadTicks: 0, lapse: 0 },
};

interface Plan {
  readonly row: number;
  /** Per shot: how wrong the bot is about disc speed, and its bow position error. */
  readonly speedFactor: number;
  readonly offset: number;
}

const rowOf = (row: number) => {
  const spec = ROWS[row];
  if (!spec) throw new Error(`bow rush bot: no row ${row}`);
  return spec;
};

const alive = (view: BowView): readonly Disc[] => view.discs.filter((d) => d.alive);

/** The row the bot goes for, by its level's taste for gold; null when every disc is down. */
export const chooseRow = (view: BowView, level: BowLevel): number | null => {
  const open = alive(view);
  if (open.length === 0) return null;
  const gold = open.find((d) => rowOf(d.row).gold);
  const far = (d: Disc): number => Math.abs(d.x - view.bowX);
  if (gold && level.gold === "always") return gold.row;
  if (gold && level.gold === "near" && far(gold) <= level.reach) return gold.row;
  return open.reduce((best, d) => (far(d) < far(best) ? d : best)).row;
};

/** Where the bow must be when the arrow leaves, so the arrow meets the disc at its row. */
export const aimX = (view: BowView, plan: Plan, level: BowLevel): number | null => {
  const disc = view.discs[plan.row];
  if (!disc?.alive) return null;
  const spec = rowOf(plan.row);
  const flight = spec.height / ARROW_STEP;
  const load = view.drawing ? LOAD_STEPS - view.drawSteps : LOAD_STEPS;
  const first = predictX(
    disc.x,
    disc.dir,
    spec.speed * plan.speedFactor,
    spec.radius,
    load + flight,
  );
  // The bow may need longer than the draw to get there; look ahead that far instead.
  const travel = Math.abs(first - view.bowX) / (level.moveSpeed / STEPS_PER_SECOND);
  const wait = Math.max(load, travel);
  const x = predictX(disc.x, disc.dir, spec.speed * plan.speedFactor, spec.radius, wait + flight);
  return Math.min(LANE_WIDTH, Math.max(0, x + plan.offset));
};

/**
 * Bot class E: a scripted shooter. The reactor kit times each shot like a reaction (a pause after
 * the last arrow), then the bot picks a disc, leads it with its level's speed error, slides the
 * bow with `draw` actions, holds the bow for the full 0.30 s and sends `release`. Everything it
 * sends is an action a finger can send; the rules enforce the draw time. Make one per seat.
 */
export const createBowBot = (): Bot<BowView, BowAction | null> => {
  const starters = ([1, 2, 3] as const).map((level) =>
    createReactorBot<BowView, true>({
      cue: (view) =>
        !view.drawing &&
        !view.winner &&
        alive(view).length > 0 &&
        (BOW_LEVELS[level].earlyDraw || view.arrow === null)
          ? `ready:${view.shots}`
          : null,
      tick: (view) => view.tick,
      respond: () => true,
      levels: { 1: BOW_REACTION[level], 2: BOW_REACTION[level], 3: BOW_REACTION[level] },
    }),
  );
  let plan: Plan | null = null;

  const drive = (view: BowView, level: BowLevel, rng: Rng): BowAction | null => {
    if (plan === null || !view.discs[plan.row]?.alive) {
      const row = chooseRow(view, level);
      if (row === null) return null;
      plan = {
        row,
        speedFactor: 1 + rng.float(-level.speedError, level.speedError),
        offset: rng.float(-level.jitter, level.jitter),
      };
    }
    const target = aimX(view, plan, level);
    if (target === null) return null;
    const gap = target - view.bowX;
    if (view.loaded && Math.abs(gap) <= level.tolerance) {
      plan = null;
      return { type: "release" };
    }
    const reach = level.moveSpeed / STEPS_PER_SECOND;
    const x = view.bowX + Math.max(-reach, Math.min(reach, gap));
    if (view.drawing && Math.abs(x - view.bowX) < 1e-6) return null;
    return { type: "draw", x };
  };

  return {
    reset() {
      plan = null;
      for (const starter of starters) starter.reset?.();
    },
    pick(view, rng, level) {
      if (view.winner !== null) return null;
      const setting = BOW_LEVELS[level];
      if (!view.drawing) {
        plan = null;
        const start = starters[level - 1]?.pick(view, rng, level);
        if (!start) return null;
        return drive(view, setting, rng);
      }
      return drive(view, setting, rng);
    },
  };
};

export const bowBot = createBowBot();
