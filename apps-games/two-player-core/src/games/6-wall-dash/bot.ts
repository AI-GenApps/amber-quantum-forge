import type { Rng } from "@web-games/kit";
import type { Bot, LevelTable } from "../../bot/types";
import { wallCandidates } from "./candidates";
import { pickDeepening } from "./deepen";
import { goalRow, masksOf, routeLength } from "./geometry";
import { pawnMoves } from "./moves";
import { legalActions } from "./rules";
import { createWallDashModel, WALLS_KEPT, type WallDashView } from "./search";
import type { WallDashAction } from "./types";

export interface WallDashLevel {
  /** Deepest search in plies; 0 means no search (easy). */
  readonly depth: number;
  /** Positions searched per decision. */
  readonly maxNodes: number;
  /** Walls must add this many steps to the rival's route to be searched. */
  readonly minGain: number;
  /** What a wall in hand is worth in the evaluation (10 is one step of route). */
  readonly wallValue: number;
  /** See `SearchSetting.urgentRoute`. */
  readonly urgentRoute: number;
  /** Probability of playing a random legal action instead of the search result. */
  readonly random: number;
}

export const WALL_DASH_LEVELS: LevelTable<WallDashLevel> = {
  1: { depth: 0, maxNodes: 0, minGain: 1, wallValue: 0, urgentRoute: 0, random: 0.2 },
  2: { depth: 2, maxNodes: 2_500, minGain: 1, wallValue: 0.6, urgentRoute: 0, random: 0.08 },
  3: { depth: 4, maxNodes: 9_000, minGain: 2, wallValue: 0.6, urgentRoute: 3, random: 0 },
};

const settingOf = (level: 2 | 3) => ({
  minGain: WALL_DASH_LEVELS[level].minGain,
  maxWalls: WALLS_KEPT,
  urgentRoute: WALL_DASH_LEVELS[level].urgentRoute,
  wallValue: WALL_DASH_LEVELS[level].wallValue,
});

/** Easy: steps along its shortest route this often, else a wall near the rival's route. */
export const EASY_STEP_CHANCE = 0.65;
export const EASY_WALL_CHANCE = 0.15;

/** The pawn move that leaves the shortest route; ties go to the bot's rng. */
const stepAlongRoute = (view: WallDashView, rng: Rng): WallDashAction | null => {
  const moves = pawnMoves(view, view.you);
  if (moves.length === 0) return null;
  const masks = masksOf(view.walls);
  const routes = moves.map((to) => routeLength(masks, to, goalRow(view.you)));
  const best = Math.min(...routes);
  return { kind: "move", to: rng.pick(moves.filter((_, i) => routes[i] === best)) };
};

const easyPick = (view: WallDashView, rng: Rng): WallDashAction => {
  const roll = rng.next();
  if (roll < EASY_STEP_CHANCE) {
    const step = stepAlongRoute(view, rng);
    if (step) return step;
  } else if (roll < EASY_STEP_CHANCE + EASY_WALL_CHANCE) {
    const near = wallCandidates(view, view.you, 0, 99);
    if (near.length > 0) return rng.pick(near).action;
  }
  return rng.pick(legalActions(view, view.you));
};

/**
 * Bot class H. Reads only its view and submits `move` or `wall` actions like a touch. Easy has no
 * search, medium searches 2 plies, hard 4 plies and walls only when they cost the rival 2 or more
 * steps. Walls are pruned to the best 12 that touch the rival's shortest route.
 */
export const createWallDashBot = (): Bot<WallDashView, WallDashAction> => {
  const models = {
    2: createWallDashModel(settingOf(2)),
    3: createWallDashModel(settingOf(3)),
  };
  return {
    pick(view, rng, level) {
      if (view.turn !== view.you || view.winner !== null) {
        throw new Error("wall dash bot: asked to move when it is not its turn");
      }
      const setting = WALL_DASH_LEVELS[level];
      if (level === 1) return easyPick(view, rng);
      if (rng.chance(setting.random)) return rng.pick(legalActions(view, view.you));
      return pickDeepening(models[level], view, rng, setting.depth, setting.maxNodes);
    },
  };
};

export const wallDashBot = createWallDashBot();
