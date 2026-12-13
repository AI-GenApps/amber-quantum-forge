import { rankOf, sameSuitRunLength, stacksOnAlternating, suitOf } from "./cards";
import { emptyColumnCount } from "./freecell";
import { applyMove, hiddenCount, isWon, legalMoves } from "./game";
import { stateKey } from "./hash";
import { canRecycle } from "./klondike";
import { drawMove, recycleMove } from "./moves";
import { canDealRow } from "./spider";
import type { GameState, Move } from "./types";

export type MoveClass = "productive" | "shuffle";

const isStockMove = (m: Move): boolean => m.kind === "draw" || m.kind === "recycle";

const boardKey = (state: GameState): string => {
  const key = stateKey(state);
  return key.slice(0, key.lastIndexOf("|m"));
};

const foundationTarget = (state: GameState, card: number): boolean =>
  state.foundation[suitOf(card)] === rankOf(card) - 1;

const spiderGain = (state: GameState, next: GameState, m: Move): boolean => {
  const source = state.tableau[m.from] as readonly number[];
  const dest = next.tableau[m.to] as readonly number[];
  const before = sameSuitRunLength(source, state.down[m.from] as number);
  const after = sameSuitRunLength(dest, next.down[m.to] as number);
  return after > before || (!canDealRow(state) && canDealRow(next));
};

const unlocksFollowUp = (next: GameState, m: Move): boolean => {
  const pile = next.tableau[m.from] as readonly number[];
  const exposed = pile[pile.length - 1];
  if (exposed === undefined || pile.length <= (next.down[m.from] as number)) return false;
  if (foundationTarget(next, exposed)) return true;
  const waste = next.waste[next.waste.length - 1];
  if (waste !== undefined && stacksOnAlternating(waste, exposed)) return true;
  return next.cells.some(
    (card, index) =>
      card >= 0 && !(m.kind === "tc" && index === m.to) && stacksOnAlternating(card, exposed),
  );
};

export const classifyMove = (
  state: GameState,
  m: Move,
  previous: GameState | null = null,
): MoveClass => {
  if (isStockMove(m)) return "productive";
  const next = applyMove(state, m);
  if (next === null || m.kind === "ft") return "shuffle";
  if (previous !== null && boardKey(next) === boardKey(previous)) return "shuffle";
  if (m.kind === "tf" || m.kind === "wf" || m.kind === "cf") return "productive";
  if (m.kind === "wt" || m.kind === "ct") return "productive";
  if (next.foundation.length > state.foundation.length) return "productive";
  if (hiddenCount(next) < hiddenCount(state)) return "productive";
  if (emptyColumnCount(next) > emptyColumnCount(state)) return "productive";
  if (state.options.variant === "spider")
    return spiderGain(state, next, m) ? "productive" : "shuffle";
  return unlocksFollowUp(next, m) ? "productive" : "shuffle";
};

export const hasProductiveTableMove = (
  state: GameState,
  previous: GameState | null = null,
): boolean =>
  !isWon(state) &&
  legalMoves(state, true).some(
    (m) => !isStockMove(m) && classifyMove(state, m, previous) === "productive",
  );

export const stockAction = (state: GameState): Move | null => {
  if (state.options.variant === "spider") return canDealRow(state) ? drawMove() : null;
  if (state.options.variant === "freecell") return null;
  if (state.stock.length > 0) return drawMove();
  return canRecycle(state) ? recycleMove() : null;
};

const stockCycleHelps = (state: GameState): boolean => {
  let current: GameState | null = state;
  const limit = (state.stock.length + state.waste.length) * 3 + 3;
  for (let i = 0; i < limit && current !== null; i++) {
    const action = stockAction(current);
    if (action === null) return false;
    current = applyMove(current, action);
    if (current !== null && hasProductiveTableMove(current)) return true;
  }
  return false;
};

export const hasUsefulMove = (state: GameState, previous: GameState | null = null): boolean => {
  if (isWon(state)) return false;
  if (hasProductiveTableMove(state, previous)) return true;
  if (stockAction(state) === null) return false;
  return state.options.variant === "klondike" ? stockCycleHelps(state) : true;
};
