import { newGame } from "../deal";
import { isWon } from "../game";
import { replay } from "../replay";
import type { DealSpec, GameState } from "../types";
import { type BestConfig, bestFirstSolve } from "./best";
import { initialSafe } from "./expand";
import { freecellHeuristic, klondikeEval, spiderHeuristic } from "./heuristics";
import type { SolveOptions, SolveResult } from "./types";

export type { SolveOptions, SolveResult, SolveStatus } from "./types";

export const DEFAULT_BUDGETS = { klondike: 300000, spider: 300000, freecell: 500000 } as const;

const klondikeHeuristic = (state: GameState): number => 700 - klondikeEval(state) / 10;

const attempts = (variant: GameState["options"]["variant"]): readonly BestConfig[] => {
  if (variant === "klondike") {
    return [3, 0, 10].map((depthWeight) => ({ heuristic: klondikeHeuristic, depthWeight }));
  }
  if (variant === "spider") {
    return [1, 4].map((depthWeight) => ({ heuristic: spiderHeuristic, depthWeight }));
  }
  return [1, 10, 20, 0, 5].map((depthWeight) => ({ heuristic: freecellHeuristic, depthWeight }));
};

export function* solveStateSteps(
  state: GameState,
  options: SolveOptions = {},
): Generator<void, SolveResult, void> {
  if (isWon(state)) return { status: "winnable", moves: [], nodes: 0 };
  const start = initialSafe(state);
  const variant = state.options.variant;
  const budget = options.budget ?? DEFAULT_BUDGETS[variant];
  const configs = attempts(variant);
  const share = Math.max(1, Math.ceil(budget / configs.length));
  let nodes = 0;
  for (const config of configs) {
    const result = bestFirstSolve(start, share, config);
    nodes += result.nodes;
    if (result.status === "winnable") return { ...result, nodes };
    if (result.status === "unwinnable") return { ...result, nodes };
    yield;
  }
  return { status: "unknown", moves: [], nodes };
}

export const solveState = (state: GameState, options: SolveOptions = {}): SolveResult => {
  const steps = solveStateSteps(state, options);
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
};

export const solveDeal = (deal: DealSpec, options: SolveOptions = {}): SolveResult => {
  const result = solveState(newGame(deal), options);
  if (result.status !== "winnable") return result;
  const check = replay(deal, result.moves);
  if (!check.ok || !check.won) return { status: "unknown", moves: [], nodes: result.nodes };
  return result;
};
