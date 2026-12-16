import { createMinimaxBot, type MinimaxLevel } from "../../bot/minimax";
import type { Bot, LevelTable } from "../../bot/types";
import { createGridSearchModel, type GridView } from "../../kits/grid";
import { evaluateSuper } from "./evaluate";
import { legalMoves, type SuperAction, type SuperState, superSpec, winningCells } from "./rules";

export type SuperView = GridView<SuperState>;

/** Depth and blunder per level. Level 1 is the scripted easy bot below; its search depth is one. */
export const SUPER_LEVELS: LevelTable<MinimaxLevel> = {
  1: { depth: 1, blunder: 0 },
  2: { depth: 3, blunder: 0.1 },
  3: { depth: 5, blunder: 0 },
};

/** Easy takes a move that wins a small board this often, and plays a random move this often otherwise. */
export const EASY_TAKE_CHANCE = 0.7;
export const EASY_RANDOM_CHANCE = 0.35;
/** Positions searched per decision, so a move never takes more than a fraction of a second. */
export const SUPER_MAX_NODES = 30_000;

export const searcher = createMinimaxBot(
  { ...createGridSearchModel(superSpec), evaluate: (view, seat) => evaluateSuper(view, seat) },
  { levels: SUPER_LEVELS, maxNodes: SUPER_MAX_NODES },
);

/** Moves that complete a line in their small board. */
export const boardWinners = (view: SuperView, moves: readonly SuperAction[]): SuperAction[] =>
  moves.filter((move) => winningCells(view, move.board, view.you).includes(move.cell));

/**
 * Bot class M: alpha-beta search over a hand-written evaluation, shallow on purpose so the hard
 * level stays beatable. Easy takes a small-board win 70% of the time, plays randomly 35% of the
 * rest, otherwise looks one move ahead. Ties are broken with the bot's own rng.
 * It reads only its view and submits `{ board, cell }` like a touch release.
 */
export const superBot: Bot<SuperView, SuperAction> = {
  pick(view, rng, level) {
    const moves = legalMoves(view);
    if (moves.length === 0) throw new Error("super tic tac toe bot: no legal move");
    if (level !== 1) return searcher.pick(view, rng, level);
    const wins = boardWinners(view, moves);
    if (wins.length > 0 && rng.chance(EASY_TAKE_CHANCE)) return rng.pick(wins);
    if (rng.chance(EASY_RANDOM_CHANCE)) return rng.pick(moves);
    return searcher.pick(view, rng, 1);
  },
};
