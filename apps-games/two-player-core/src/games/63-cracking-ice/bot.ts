import type { Rng } from "@web-games/kit";
import { createHeuristicBot, type HeuristicLevel } from "../../bot/heuristic";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { CHAR_R, WHOLE } from "./constants";
import { type Point, regions, rollout, room, tileBeyond } from "./rollout";
import type { IceAction, IceView } from "./types";

export interface IceBotLevel {
  /** Steps between looks at the floor (0.35 s, 0.2 s, 0.1 s). */
  readonly reaction: number;
  /** Steps the rollout looks ahead (1, 3 and 6 tiles at top speed). */
  readonly horizon: number;
  /** How much the rival's reachable floor counts against a move. */
  readonly rivalWeight: number;
  /** Bonus for a shove that sends the rival onto a broken (cracked) tile; 0 never shoves. */
  readonly shoveBonus: number;
}

export const ICE_BOT_LEVELS: LevelTable<IceBotLevel> = {
  1: { reaction: 21, horizon: 18, rivalWeight: 0.2, shoveBonus: 0 },
  2: { reaction: 12, horizon: 54, rivalWeight: 0.6, shoveBonus: 25 },
  3: { reaction: 6, horizon: 108, rivalWeight: 1, shoveBonus: 60 },
};

/** Noise on the score as a fraction of the best-to-worst spread: 15%, 7%, 2%. */
const PICK_LEVELS: LevelTable<HeuristicLevel> = {
  1: { noise: 0.15, random: 0.05 },
  2: { noise: 0.07, random: 0 },
  3: { noise: 0.02, random: 0 },
};

/** A fall scores far below any floor count; a rival's fall far above. */
const FALL = 300;
const DIRECTIONS = 12;
const SHOVE_RANGE = 4 * CHAR_R;
/** A tile with this many steps left counts as a hole by the time a shoved character slides onto it. */
const HOLE_SOON = 12;
const SHOVE_BASE = 150;
/** Walking on cracked tiles costs, open ice around the end of the path pays. */
const RISK_WEIGHT = 1;
const ROOM_WEIGHT = 0.5;

export const STICKS: readonly Extract<IceAction, { type: "steer" }>[] = Array.from(
  { length: DIRECTIONS },
  (_, i) => ({
    type: "steer",
    x: Math.cos((i / DIRECTIONS) * 2 * Math.PI),
    y: Math.sin((i / DIRECTIONS) * 2 * Math.PI),
  }),
);

interface Look {
  readonly view: IceView;
  readonly setting: IceBotLevel;
}

/** The stick as a unit vector in view coordinates (the screen's y runs down). */
const heading = (stick: Extract<IceAction, { type: "steer" }>): Point => ({
  x: stick.x,
  y: -stick.y,
});

/**
 * A shove: the rival is within a few radii, the stick points at it and the tile it would be sent
 * onto is broken or about to break. Straight-line rollouts cannot see the bounce, so a good shove
 * is scored on its own, above any safe walk; the next look (a few steps on) plans again.
 */
const shoveValue = (view: IceView, setting: IceBotLevel, dir: Point): number | null => {
  if (setting.shoveBonus === 0) return null;
  const rival = view.skaters[view.you === "p1" ? "p2" : "p1"];
  const me = view.skaters[view.you];
  const gap = Math.hypot(rival.x - me.x, rival.y - me.y);
  if (gap >= SHOVE_RANGE) return null;
  const aimed = ((rival.x - me.x) * dir.x + (rival.y - me.y) * dir.y) / (gap || 1);
  if (aimed < 0.8) return null;
  const beyond = tileBeyond(view, dir);
  return beyond !== WHOLE && beyond <= HOLE_SOON ? SHOVE_BASE + setting.shoveBonus : null;
};

const scoreStick = (look: Look, stick: Extract<IceAction, { type: "steer" }>): number => {
  const { view, setting } = look;
  const dir = heading(stick);
  const shoved = shoveValue(view, setting, dir);
  if (shoved !== null) return shoved;
  const run = rollout(view, dir, setting.horizon);
  if (run.meFellAt !== null) return -FALL + run.meFellAt;
  if (run.rivalFellAt !== null) return FALL - run.rivalFellAt;
  const { mine, theirs } = regions(run);
  return mine - setting.rivalWeight * theirs - RISK_WEIGHT * run.risk + ROOM_WEIGHT * room(run);
};

/**
 * Bot class M: a heuristic planner. Every `reaction` steps it scores 12 stick directions with a
 * short rollout on its own copy of the floor (public: tiles and both characters): a fall is the
 * worst result, otherwise it counts the tiles it can still reach against the rival's. It sends the
 * same `steer` vector a player's thumb makes, at the same speed cap, and keeps it until the next look.
 */
export const createIceBot = (
  levels: LevelTable<IceBotLevel> = ICE_BOT_LEVELS,
): Bot<IceView, IceAction | null> => {
  const picker = createHeuristicBot<Look, Extract<IceAction, { type: "steer" }>>(
    { candidates: () => STICKS, score: scoreStick },
    PICK_LEVELS,
  );
  let nextLook = 0;
  return {
    reset() {
      nextLook = 0;
    },
    pick(view: IceView, rng: Rng, level: BotLevel): IceAction | null {
      if (view.over || view.skaters[view.you].fallen) return null;
      if (view.tick < nextLook) return null;
      const setting = levels[level];
      const first = nextLook === 0;
      nextLook = view.tick + (first ? Math.min(setting.reaction, 10) : setting.reaction);
      return picker.pick({ view, setting }, rng, level);
    },
  };
};
