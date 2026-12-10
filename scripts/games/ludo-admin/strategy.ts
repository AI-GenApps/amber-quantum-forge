import {
  absoluteCellOf,
  applyMove,
  type LudoMatchState as EngineState,
  isSafeCell,
} from "../../../packages/api/src/games/ludo/engine";

export const STRATEGIES = ["first", "random", "aggressive", "idle"] as const;
export type Strategy = (typeof STRATEGIES)[number];

export function parseStrategy(value: string): Strategy {
  if ((STRATEGIES as readonly string[]).includes(value)) return value as Strategy;
  throw new Error(`Unknown strategy '${value}' (use ${STRATEGIES.join("|")})`);
}

/** Rank a legal move: captures > finishing > leaving the yard > safe squares > progress. */
function scoreMove(state: EngineState, tokenId: number): number {
  const { state: next, events } = applyMove(state, tokenId);
  const mover = state.players[state.currentPlayerIndex];
  const before = mover.tokens.find((token) => token.id === tokenId);
  const after = next.players[state.currentPlayerIndex].tokens.find((token) => token.id === tokenId);
  if (!before || !after) return 0;
  let score = after.pathPosition;
  score += events.filter((event) => event.type === "tokenCaptured").length * 1000;
  if (events.some((event) => event.type === "tokenFinished")) score += 500;
  if (before.pathPosition < 0) score += 200;
  if (
    after.pathPosition >= 0 &&
    after.pathPosition < 51 &&
    isSafeCell(absoluteCellOf(mover.color, after.pathPosition))
  ) {
    score += 30;
  }
  return score;
}

/**
 * Picks the token to move for a seat that is on turn with a pending roll.
 * `idle` never acts, so it must be filtered out by the caller before this is used.
 */
export function chooseToken(
  strategy: Strategy,
  state: EngineState,
  legal: readonly number[],
  rng: () => number,
): number {
  if (legal.length === 0) throw new Error("chooseToken called with no legal moves");
  switch (strategy) {
    case "first":
      return legal[0];
    case "random":
      return legal[Math.min(legal.length - 1, Math.floor(rng() * legal.length))];
    case "aggressive": {
      let best = legal[0];
      let bestScore = Number.NEGATIVE_INFINITY;
      for (const tokenId of legal) {
        const score = scoreMove(state, tokenId);
        if (score > bestScore) {
          best = tokenId;
          bestScore = score;
        }
      }
      return best;
    }
    case "idle":
      throw new Error("The idle strategy never moves");
  }
}
