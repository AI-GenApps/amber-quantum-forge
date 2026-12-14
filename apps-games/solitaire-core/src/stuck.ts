import { applyMove, isStuck, isWon, legalMoves } from "./game";
import { stateKey } from "./hash";
import type { SolveResult } from "./solver";
import type { GameState, Move } from "./types";
import { classifyMove, stockAction } from "./useful";

export const STUCK_BUDGET = 20000;
export const PLAN_PLIES = 3;
export const PLAN_NODE_CAP = 4000;

export interface StuckGate {
  readonly stock: Move | null;
  readonly dead: boolean;
}

export type StuckKind = "stock" | "hopeless" | "unclear";

const isStockMove = (m: Move): boolean => m.kind === "draw" || m.kind === "recycle";

export interface PassHistory {
  readonly log: readonly Move[];
  readonly past: readonly GameState[];
}

export const stockPassDone = (state: GameState, history: PassHistory): boolean => {
  if (state.stock.length > 0) return false;
  const { log, past } = history;
  let run = 0;
  while (run < log.length && isStockMove(log[log.length - 1 - run] as Move)) run += 1;
  if (run === 0) return false;
  let recycled = false;
  for (let i = log.length - run; i < log.length; i++)
    recycled ||= (log[i] as Move).kind === "recycle";
  if (recycled) return true;
  const since = past[past.length - run];
  return since !== undefined && since.waste.length === 0;
};

const boardKey = (state: GameState): string => {
  const key = stateKey(state);
  return key.slice(0, key.lastIndexOf("|m"));
};

interface Node {
  readonly state: GameState;
  readonly previous: GameState | null;
  readonly parked: number;
}

export const hasShortPlan = (
  state: GameState,
  previous: GameState | null = null,
  plies: number = PLAN_PLIES,
  cap: number = PLAN_NODE_CAP,
): boolean => {
  const seen = new Set<string>([boardKey(state)]);
  if (previous !== null) seen.add(boardKey(previous));
  let frontier: Node[] = [{ state, previous, parked: 0 }];
  let examined = 0;
  for (let ply = 1; ply <= plies; ply++) {
    const next: Node[] = [];
    for (const node of frontier) {
      for (const m of legalMoves(node.state, true)) {
        if (isStockMove(m)) continue;
        if (++examined > cap) return false;
        const takesParked = m.kind === "ct" && (node.parked & (1 << m.from)) !== 0;
        if (!takesParked && classifyMove(node.state, m, node.previous) === "productive")
          return true;
        if (ply === plies) continue;
        const after = applyMove(node.state, m);
        if (after === null) continue;
        const key = boardKey(after);
        if (seen.has(key)) continue;
        seen.add(key);
        next.push({
          state: after,
          previous: node.state,
          parked: m.kind === "tc" ? node.parked | (1 << m.to) : node.parked,
        });
      }
    }
    if (next.length === 0) return false;
    frontier = next;
  }
  return false;
};

export const stuckGate = (
  state: GameState,
  previous: GameState | null = null,
  history: PassHistory | null = null,
): StuckGate | null => {
  if (isWon(state)) return null;
  const stock = stockAction(state);
  if (isStuck(state)) return { stock: null, dead: true };
  if (hasShortPlan(state, previous)) return null;
  if (
    stock !== null &&
    history !== null &&
    state.options.variant === "klondike" &&
    !stockPassDone(state, history)
  ) {
    return null;
  }
  return { stock, dead: false };
};

export const stuckVerdict = (gate: StuckGate, solved: SolveResult | null): StuckKind | null => {
  if (gate.dead) return "hopeless";
  if (solved === null) return null;
  if (solved.status === "winnable") {
    const first = solved.moves[0];
    return gate.stock !== null && first !== undefined && isStockMove(first) ? "stock" : null;
  }
  if (solved.status === "unwinnable") return "hopeless";
  return gate.stock !== null ? "stock" : "unclear";
};
