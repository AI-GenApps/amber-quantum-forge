import { hashSeed, shouldBlunder } from "@repo/match-core";
import {
  chooseMove,
  coordinate,
  createGame,
  getPersona,
  legalMoves,
  moveFromCoordinate,
  type PersonaId,
} from "@web-games/chess-core";
import { moveToUci, Searcher, START_FEN } from "@web-games/chess-engine";

/// The server bot's move chooser (epic 33, `bot-policy.md`). The unrated quick-match bot plays
/// with the same original UCI engine the clients ship (`@web-games/chess-engine`), run in-process
/// inside a strict time budget, with its strength mapped from the persona's display rating:
/// a search depth cap plus a blunder rate. If the engine fails or finds nothing, a bounded
/// search from `@web-games/chess-core` (node budget, no clock) answers instead, so a bot never
/// stalls a game.

/** The most one bot move may spend searching (ms). */
export const BOT_MOVE_BUDGET_MS = 250;

export interface BotStrength {
  /** Deepest iteration the engine may finish. */
  maxDepth: number;
  /** Probability the bot plays a clearly weaker move instead of its best. */
  blunderRate: number;
}

/** Engine depth and blunder rate for a persona rating (lower rating, shallower and sloppier). */
export function botStrength(rating: number): BotStrength {
  if (rating < 800) return { maxDepth: 1, blunderRate: 0.3 };
  if (rating < 1100) return { maxDepth: 2, blunderRate: 0.2 };
  if (rating < 1400) return { maxDepth: 3, blunderRate: 0.12 };
  if (rating < 1700) return { maxDepth: 4, blunderRate: 0.06 };
  if (rating < 2000) return { maxDepth: 6, blunderRate: 0.03 };
  return { maxDepth: 8, blunderRate: 0.01 };
}

/**
 * The bounded chess-core persona closest to `rating`, never stronger than the Tactician: the
 * fallback and the blunder picker must stay cheap (their node budgets are fixed, not timed).
 */
function boundedPersona(rating: number): PersonaId {
  if (rating < 800) return "pip";
  if (rating < 1200) return "odette";
  return "ravi";
}

export interface BotMoveRequest {
  /** The position before the bot moves. */
  fen: string;
  /** Every move played so far (UCI), so repetitions are seen. */
  movesUci: readonly string[];
  /** The persona's display rating. */
  rating: number;
  /** Include the match id and ply: a retried request then reproduces the same decision. */
  seed: string;
  budgetMs?: number;
}

export interface BotMoveResult {
  uci: string;
  source: "engine" | "blunder" | "fallback";
  elapsedMs: number;
}

export interface BotMoveDeps {
  /** The engine's best move within `budgetMs`, or null when it has none. May throw. */
  engineMove(request: BotMoveRequest, budgetMs: number): string | null;
  /** A bounded chess-core move (`persona` picks how sloppy), or null when the game is over. */
  boundedMove(request: BotMoveRequest, persona: PersonaId): string | null;
  nowMs(): number;
}

let searcher: Searcher | null = null;

function engineMove(request: BotMoveRequest, budgetMs: number): string | null {
  searcher ??= new Searcher(4);
  searcher.newGame();
  let ok = searcher.setFen(START_FEN) === null;
  for (const uci of request.movesUci) {
    if (!ok) break;
    ok = searcher.playUci(uci);
  }
  // Too long a history for the engine (or a replay mismatch): search from the position alone.
  if (!ok) {
    searcher.newGame();
    if (searcher.setFen(request.fen) !== null) return null;
  }
  const result = searcher.searchSync({
    depth: botStrength(request.rating).maxDepth,
    movetime: budgetMs,
  });
  return result.bestMove === 0 ? null : moveToUci(result.bestMove, false);
}

function boundedMove(request: BotMoveRequest, persona: PersonaId): string | null {
  const game = createGame(request.fen);
  const seed = hashSeed(request.seed);
  const move = chooseMove(game.position(), getPersona(persona), seed);
  if (move) return coordinate(move);
  const [first] = legalMoves(game.position());
  return first ? coordinate(first) : null;
}

export const defaultBotMoveDeps: BotMoveDeps = {
  engineMove,
  boundedMove,
  nowMs: () => performance.now(),
};

/** Whether `uci` is a legal move of `fen` (the guard around everything an engine returns). */
function isLegal(fen: string, uci: string): boolean {
  return moveFromCoordinate(createGame(fen).position(), uci) !== null;
}

/**
 * Chooses the bot's move. The engine plays its best move, except with the persona's blunder
 * rate, when a bounded weak persona picks instead. Anything illegal or missing falls back to the
 * bounded search. Throws only when the position has no legal move (the caller never asks then).
 */
export function chooseBotMove(
  request: BotMoveRequest,
  deps: BotMoveDeps = defaultBotMoveDeps,
): BotMoveResult {
  const started = deps.nowMs();
  const budgetMs = request.budgetMs ?? BOT_MOVE_BUDGET_MS;
  const finish = (uci: string, source: BotMoveResult["source"]): BotMoveResult => ({
    uci,
    source,
    elapsedMs: deps.nowMs() - started,
  });
  const fallback = (): BotMoveResult => {
    const uci = deps.boundedMove(request, boundedPersona(request.rating));
    if (!uci || !isLegal(request.fen, uci)) {
      throw new Error("chess bot: no legal move to play");
    }
    return finish(uci, "fallback");
  };

  if (shouldBlunder(`${request.seed}:blunder`, botStrength(request.rating).blunderRate)) {
    const weak = deps.boundedMove(request, boundedPersona(Math.min(request.rating, 1000)));
    if (weak && isLegal(request.fen, weak)) return finish(weak, "blunder");
  }
  try {
    const best = deps.engineMove(request, budgetMs);
    if (best && isLegal(request.fen, best)) return finish(best, "engine");
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "chess_bot_engine_failed",
        message: (error instanceof Error ? error.message : String(error)).slice(0, 300),
      }),
    );
  }
  return fallback();
}

/** Test seam: forgets the shared engine instance. */
export function resetBotEngine(): void {
  searcher = null;
}
