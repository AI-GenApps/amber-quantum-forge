import { createHeuristicBot, type HeuristicLevel } from "../../bot/heuristic";
import type { Bot, LevelTable } from "../../bot/types";
import { distinctMoves, type MoveAction } from "./moves";
import { isStrongMove, scoreAction } from "./scoring";
import type { ChaseAction, ChaseView } from "./state";

/** Seconds the bot waits before each action (draw or move), per level; the runner uses steps. */
export const CHASE_BOT_THINK_TICKS: LevelTable<number> = { 1: 54, 2: 42, 3: 30 };

/** Easy: how often it takes a launch, and how often it takes a castle or bump move when one exists. */
export const EASY_LAUNCH_CHANCE = 0.5;
export const EASY_STRONG_CHANCE = 0.4;

/** Medium blurs its best move with 10% random play, hard never plays at random. */
const LEVELS: LevelTable<HeuristicLevel> = {
  1: { noise: 1, random: 1 },
  2: { noise: 0.05, random: 0.1 },
  3: { noise: 0.01, random: 0 },
};

const movesOf = (view: ChaseView): readonly MoveAction[] =>
  view.shown === null ? [] : distinctMoves(view.pawns, view.you, view.shown);

const scorer = (careful: boolean) =>
  createHeuristicBot<ChaseView, MoveAction>(
    {
      candidates: movesOf,
      score: (view, action) => scoreAction(view, action, careful),
    },
    LEVELS,
  );

/**
 * Heuristic bot (class M). It draws on its turn and plays the shown card through the same
 * `move` and `swap` actions a player has. It reads only the view: the shown card, the public
 * discard pile and the pawns, never the order of the deck.
 */
export const createChaseBot = (): Bot<ChaseView, ChaseAction | null> => {
  const medium = scorer(false);
  const hard = scorer(true);
  return {
    pick(view, rng, level) {
      if (view.winner !== null || view.turn !== view.you) return null;
      if (view.phase === "draw") return { type: "draw" };
      const moves = movesOf(view);
      if (moves.length === 0) return null;
      if (level === 1) {
        const launches = moves.filter(
          (m) => m.type === "move" && view.pawns[view.you][m.pawn] === 0,
        );
        if (launches.length > 0 && rng.chance(EASY_LAUNCH_CHANCE)) return rng.pick(launches);
        const strong = moves.filter((m) => isStrongMove(view, m));
        if (strong.length > 0 && rng.chance(EASY_STRONG_CHANCE)) return rng.pick(strong);
        return rng.pick(moves);
      }
      return (level === 2 ? medium : hard).pick(view, rng, level);
    },
  };
};
